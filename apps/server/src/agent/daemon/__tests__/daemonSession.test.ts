import { describe, expect, test } from 'bun:test';
import type { AgentEvent } from '../../events';
import { DaemonSession } from '../daemonSession';
import type { DaemonToHostMessage } from '../protocol';
import type { QueryHandle, QueryParams, SdkUserMessage } from '../daemonSession';

/** Steuerbare Fake-Query: Test schiebt SDK-Messages rein, Daemon konsumiert. */
class FakeQuery implements QueryHandle {
  readonly promptMessages: SdkUserMessage[] = [];
  interruptCalls = 0;
  private queue: unknown[] = [];
  private waiter: (() => void) | null = null;
  private ended = false;
  private failure: Error | null = null;

  constructor(prompt: AsyncIterable<SdkUserMessage>) {
    // Wie das echte SDK: die Prompt-Quelle im Hintergrund konsumieren.
    void (async () => {
      for await (const message of prompt) {
        this.promptMessages.push(message);
      }
    })();
  }

  push(message: unknown): void {
    this.queue.push(message);
    this.waiter?.();
  }

  end(): void {
    this.ended = true;
    this.waiter?.();
  }

  fail(error: Error): void {
    this.failure = error;
    this.waiter?.();
  }

  async interrupt(): Promise<void> {
    this.interruptCalls += 1;
  }

  async *[Symbol.asyncIterator](): AsyncIterator<unknown> {
    for (;;) {
      while (this.queue.length > 0) {
        yield this.queue.shift();
      }
      if (this.failure) throw this.failure;
      if (this.ended) return;
      await new Promise<void>((resolve) => {
        this.waiter = resolve;
      });
      this.waiter = null;
    }
  }
}

interface Harness {
  session: DaemonSession;
  emitted: DaemonToHostMessage[];
  queries: FakeQuery[];
  queryParams: QueryParams[];
}

function makeHarness(
  options: {
    interruptGraceMs?: number;
    uploadsDir?: string;
    readFile?: (path: string) => Uint8Array;
  } = {},
): Harness {
  const emitted: DaemonToHostMessage[] = [];
  const queries: FakeQuery[] = [];
  const queryParams: QueryParams[] = [];
  const session = new DaemonSession({
    cwd: '/work',
    ...options,
    emit: (message) => emitted.push(message),
    createQuery: (params) => {
      queryParams.push(params);
      const q = new FakeQuery(params.prompt);
      queries.push(q);
      return q;
    },
  });
  return { session, emitted, queries, queryParams };
}

/** Event-Nachrichten eines Turns aus dem emit-Protokoll ziehen. */
function eventsFor(emitted: DaemonToHostMessage[], turnId: string): AgentEvent[] {
  return emitted.flatMap((m) => (m.kind === 'event' && m.turnId === turnId ? [m.event] : []));
}

async function tick(times = 5): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await Bun.sleep(0);
  }
}

const START = {
  turnId: 't-1',
  prompt: 'Baue eine Todo-App',
  resumeSessionId: null,
  model: 'claude-sonnet-5-5',
};

describe('DaemonSession', () => {
  test('startTurn erzeugt die Query mit cwd/model/resume und schiebt den Prompt hinein', async () => {
    const h = makeHarness();
    h.session.startTurn({ ...START, resumeSessionId: 'sess-alt' });
    await tick();

    expect(h.queryParams).toHaveLength(1);
    expect(h.queryParams[0]).toMatchObject({
      cwd: '/work',
      model: 'claude-sonnet-5-5',
      resumeSessionId: 'sess-alt',
    });
    expect(h.queries[0]?.promptMessages).toEqual([
      {
        type: 'user',
        message: { role: 'user', content: 'Baue eine Todo-App' },
        parent_tool_use_id: null,
      },
    ]);
  });

  test('SDK-Messages werden als AgentEvents mit turnId emittiert', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();

    const q = h.queries[0]!;
    q.push({ type: 'system', subtype: 'init', session_id: 'sess-1' });
    q.push({
      type: 'stream_event',
      event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hallo' } },
    });
    q.push({ type: 'result', subtype: 'success', session_id: 'sess-1' });
    await tick();

    expect(eventsFor(h.emitted, 't-1')).toEqual([
      { type: 'session', sessionId: 'sess-1' },
      { type: 'text-delta', text: 'Hallo' },
      { type: 'turn-completed', sessionId: 'sess-1' },
    ]);
  });

  test('der zweite Turn nutzt DIESELBE Query weiter (kein resume, kein Neuaufbau)', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();
    h.queries[0]!.push({ type: 'result', subtype: 'success', session_id: 'sess-1' });
    await tick();

    h.session.startTurn({ ...START, turnId: 't-2', prompt: 'weiter', resumeSessionId: 'sess-1' });
    await tick();

    expect(h.queries).toHaveLength(1);
    expect(h.queries[0]!.promptMessages).toHaveLength(2);
    expect(h.queries[0]!.promptMessages[1]?.message.content).toBe('weiter');

    h.queries[0]!.push({ type: 'result', subtype: 'success', session_id: 'sess-1' });
    await tick();
    expect(eventsFor(h.emitted, 't-2')).toEqual([{ type: 'turn-completed', sessionId: 'sess-1' }]);
  });

  test('interrupt ruft query.interrupt() und meldet turn-aborted SOFORT, ohne Fehler-Event', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();

    h.session.interrupt('t-1');
    await tick();
    expect(h.queries[0]!.interruptCalls).toBe(1);
    // Nicht erst beim SDK-result: der Host hat seinen Stream schon beendet,
    // und der Turn muss im Daemon genauso frei sein.
    expect(eventsFor(h.emitted, 't-1')).toEqual([{ type: 'turn-aborted' }]);

    // Das SDK beendet den unterbrochenen Turn mit einem error-result — ein
    // Nachzügler, der nichts mehr meldet.
    h.queries[0]!.push({ type: 'result', subtype: 'error_during_execution', session_id: 's-1' });
    await tick();
    expect(eventsFor(h.emitted, 't-1')).toEqual([{ type: 'turn-aborted' }]);
  });

  test('nach einem Interrupt läuft der nächste Turn über dieselbe Query (Session lebt weiter)', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();
    h.session.interrupt('t-1');
    h.queries[0]!.push({ type: 'result', subtype: 'error_during_execution', session_id: 's-1' });
    await tick();

    h.session.startTurn({ ...START, turnId: 't-2', prompt: 'stattdessen das' });
    await tick();

    expect(h.queries).toHaveLength(1);
    expect(h.queries[0]!.promptMessages).toHaveLength(2);
  });

  test('Modellwechsel: neue Query OHNE resume (Resume über Modellgrenzen hängt)', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();
    h.queries[0]!.push({ type: 'result', subtype: 'success', session_id: 'sess-1' });
    await tick();

    h.session.startTurn({
      turnId: 't-2',
      prompt: 'weiter',
      resumeSessionId: 'sess-1',
      model: 'claude-opus-5-5',
    });
    await tick();

    expect(h.queries).toHaveLength(2);
    expect(h.queryParams[1]).toMatchObject({ model: 'claude-opus-5-5', resumeSessionId: null });
  });

  test('stirbt die Query mitten im Turn, gibt es error + turn-aborted und der nächste Turn baut neu auf', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();
    h.queries[0]!.fail(new Error('SDK explodiert'));
    await tick();

    const events = eventsFor(h.emitted, 't-1');
    expect(events[0]?.type).toBe('error');
    expect(events.at(-1)).toEqual({ type: 'turn-aborted' });

    h.session.startTurn({ ...START, turnId: 't-2', resumeSessionId: 'sess-1' });
    await tick();
    expect(h.queries).toHaveLength(2);
    expect(h.queryParams[1]).toMatchObject({ resumeSessionId: 'sess-1' });
  });

  test('endet die Query still mitten im Turn, wird das ebenfalls als Abbruch gemeldet', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();
    h.queries[0]!.end();
    await tick();

    const events = eventsFor(h.emitted, 't-1');
    expect(events.at(-1)).toEqual({ type: 'turn-aborted' });
  });

  test('startTurn während eines laufenden Turns wird abgewiesen (Host serialisiert eigentlich)', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();

    h.session.startTurn({ ...START, turnId: 't-2' });
    await tick();

    // Die Ablehnung wird als EIGENE Nachricht gemeldet, nicht nur als Fehlertext
    // im Event-Strom: nur so kann der Host maschinell darauf reagieren und den
    // verklemmten Daemon neu starten lassen.
    expect(h.emitted).toContainEqual({ kind: 'turn-rejected', turnId: 't-2' });
    const events = eventsFor(h.emitted, 't-2');
    // Kein error-Event mehr: die Ablehnung ist ein behandelbarer Zustand, keine
    // Fehlermeldung fuer den Nutzer. Was er zu sehen bekommt, entscheidet der
    // Host, nachdem der Heilungsversuch gelaufen ist.
    expect(events.find((e) => e.type === 'error')).toBeUndefined();
    expect(events.at(-1)).toEqual({ type: 'turn-aborted' });
    // Der laufende Turn ist davon unberührt.
    h.queries[0]!.push({ type: 'result', subtype: 'success', session_id: 's-1' });
    await tick();
    expect(eventsFor(h.emitted, 't-1').at(-1)).toEqual({
      type: 'turn-completed',
      sessionId: 's-1',
    });
  });

  test('interrupt für einen fremden/beendeten Turn ist ein No-Op', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();

    h.session.interrupt('t-anders');
    await tick();
    expect(h.queries[0]!.interruptCalls).toBe(0);
  });
});

/**
 * Reisst die WebSocket zum Host mitten im Turn ab (msb-NAT verschluckt
 * FIN/RST), synthetisiert der Host `turn-aborted` und beendet den Turn. Der
 * Daemon erfuhr davon NICHTS: seine SDK-Query lief weiter, currentTurnId blieb
 * gesetzt. Beim naechsten start-turn griff die Notwehr-Sperre und wies jeden
 * Folge-Turn ab — „Turn abgewiesen — es laeuft bereits ein Turn." Der Nutzer
 * kam nicht mehr weiter, bis die verwaiste Query zufaellig von selbst endete.
 */
describe('Verbindungsabbruch mitten im Turn', () => {
  test('abandonTurn gibt den Turn frei und laesst den naechsten wieder zu', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();

    // Host weg — der Daemon merkt das nur ueber den close-Handler.
    h.session.abandonTurn();
    await tick();

    h.session.startTurn({ ...START, turnId: 't-2' });
    await tick();

    const zweiter = eventsFor(h.emitted, 't-2');
    expect(zweiter.find((e) => e.type === 'error')).toBeUndefined();
    expect(zweiter.find((e) => e.type === 'turn-aborted')).toBeUndefined();
  });

  test('bricht die laufende SDK-Arbeit ab, statt sie weiterlaufen zu lassen', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();

    h.session.abandonTurn();
    await tick();

    // Ohne interrupt generierte das SDK weiter — Tokens fuer eine Antwort, die
    // niemand mehr entgegennimmt, und der naechste Prompt liefe hinein.
    expect(h.queries[0]?.interruptCalls).toBe(1);
  });

  test('ist folgenlos, wenn gerade kein Turn laeuft', () => {
    const h = makeHarness();
    expect(() => h.session.abandonTurn()).not.toThrow();
    expect(h.queries.length).toBe(0);
  });

  test('die SDK-Query bleibt am Leben — der naechste Turn resumt nahtlos', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();
    h.session.abandonTurn();
    await tick();

    // Wie der Host: mit der gespeicherten Sitzung. (Ohne — `null` — verlangt
    // er ausdrücklich einen frischen Start, s. „Folge-Turn direkt nach einem
    // Abbruch".)
    h.session.startTurn({ ...START, turnId: 't-2', resumeSessionId: 's-1' });
    await tick();

    // KEINE zweite Query: der Abbruch betrifft den Turn, nicht die Sitzung.
    expect(h.queries.length).toBe(1);
  });
});

/**
 * M3 aus dem Zustandsmaschinen-Audit: Nach abandonTurn laeuft die geteilte
 * SDK-Query weiter (interrupt() ist fire-and-forget und stoppt eine an totem
 * Upstream haengende Generierung nicht sofort). handleMessage las die turnId
 * aber zum LIEFERzeitpunkt — kam nach Reconnect schon der naechste Turn, wurden
 * die Nachzuegler der aufgegebenen Generation dem NEUEN Turn zugeschrieben:
 * Alt-Text unter der neuen Bubble, und ihr spaetes result beendete den neuen
 * Turn vorzeitig. Da beide Generationen dieselbe seriell verarbeitete Query
 * teilen, gilt: alles bis zum naechsten result gehoert der aufgegebenen
 * Generation und ist still zu verwerfen.
 */
describe('Nachzuegler der aufgegebenen Generation (M3)', () => {
  test('veraltete SDK-Messages nach abandonTurn landen nicht im naechsten Turn', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();

    h.session.abandonTurn();
    h.session.startTurn({ ...START, turnId: 't-2', prompt: 'neu', resumeSessionId: 's-1' });
    await tick();

    // Nachzuegler der ALTEN Generation (dieselbe haengende Query):
    h.queries[0]!.push({
      type: 'stream_event',
      event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'ALT' } },
    });
    h.queries[0]!.push({ type: 'result', subtype: 'success', session_id: 's-alt' });
    await tick();

    // Weder Alt-Text noch vorzeitiges turn-completed unter t-2.
    expect(eventsFor(h.emitted, 't-2')).toEqual([]);

    // Die ECHTE Antwort von t-2 kommt danach normal durch.
    h.queries[0]!.push({
      type: 'stream_event',
      event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'NEU' } },
    });
    h.queries[0]!.push({ type: 'result', subtype: 'success', session_id: 's-neu' });
    await tick();
    expect(eventsFor(h.emitted, 't-2')).toEqual([
      { type: 'text-delta', text: 'NEU' },
      { type: 'turn-completed', sessionId: 's-neu' },
    ]);
  });

  test('ein Nachzuegler-Result VOR dem naechsten startTurn raeumt die Sperre — der Folge-Turn laeuft normal', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();

    h.session.abandonTurn();
    // Die alte Generation endet, BEVOR der naechste Turn startet.
    h.queries[0]!.push({ type: 'result', subtype: 'error_during_execution', session_id: 's-1' });
    await tick();

    h.session.startTurn({ ...START, turnId: 't-2', prompt: 'neu', resumeSessionId: 's-1' });
    await tick();
    h.queries[0]!.push({ type: 'result', subtype: 'success', session_id: 's-2' });
    await tick();

    // Pinnt: die Generationsgrenze muss auch OHNE aktiven Turn erkannt werden
    // (Verwerfen-Check vor dem "kein Turn"-Early-Return) — sonst schluckte die
    // Sperre die echte Antwort von t-2.
    expect(eventsFor(h.emitted, 't-2')).toEqual([{ type: 'turn-completed', sessionId: 's-2' }]);
  });

  test('stirbt die geteilte Query nach abandon + neuem Turn, endet t-2 weiterhin mit turn-aborted', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();

    h.session.abandonTurn();
    h.session.startTurn({ ...START, turnId: 't-2', prompt: 'neu', resumeSessionId: 's-1' });
    await tick();

    h.queries[0]!.fail(new Error('Upstream tot'));
    await tick();

    // Die Verwerfen-Sperre darf das Query-Ende NICHT unterdruecken — der Host
    // braucht den Abbruch, sonst haengt t-2 bis in den Watchdog.
    expect(eventsFor(h.emitted, 't-2').at(-1)).toEqual({ type: 'turn-aborted' });
  });
});

/**
 * `resumeSessionId: null` heisst laut protocol.ts „frischer Start (die
 * Recovery-Politik liegt beim Host)". chatService verlaesst sich darauf: nach
 * einem Haenger startet der zweite Versuch bewusst OHNE Resume und stellt dem
 * Prompt die Historie voran, um eine korrupte Sitzung zu heilen.
 *
 * Der Daemon verwarf `this.live` aber NUR bei einem Modellwechsel. Bei gleichem
 * Modell landete der Heilungsversuch in genau der haengenden Query, die er
 * heilen sollte — der Nutzer sah bei jedem Versuch dasselbe Timeout.
 */
describe('resumeSessionId: null verlangt einen frischen Start', () => {
  test('verwirft eine Query, die bereits eine Sitzung hat', async () => {
    const h = makeHarness();
    h.session.startTurn({ ...START, resumeSessionId: 'sess-a' });
    await tick();
    // Sitzung etabliert (das SDK meldet sie ueber ein system/init-Message).
    h.queries[0]?.push({ type: 'system', subtype: 'init', session_id: 'sess-a' });
    await tick();
    h.queries[0]?.push({ type: 'result', subtype: 'success', session_id: 'sess-a' });
    await tick();

    h.session.startTurn({ ...START, turnId: 't-2', resumeSessionId: null });
    await tick();

    // Zweite Query, bewusst ohne Resume.
    expect(h.queries.length).toBe(2);
    expect(h.queryParams[1]?.resumeSessionId).toBeNull();
    // Die alte, moeglicherweise haengende Query MUSS interruptet werden — nur
    // input.end() zu rufen laesst sie weitergenerieren, und zwei Agenten
    // schrieben dann gleichzeitig in denselben Workspace.
    expect(h.queries[0]?.interruptCalls).toBe(1);
  });

  test('haelt an der Query fest, solange sie noch keine Sitzung hat', async () => {
    // Sonst risse jeder Turn vor der ersten Sitzungsmeldung die Query ab und
    // der langlebige Streaming-Input waere wertlos.
    const h = makeHarness();
    h.session.startTurn({ ...START, resumeSessionId: null });
    await tick();
    h.queries[0]?.push({ type: 'result', subtype: 'success', session_id: null });
    await tick();

    h.session.startTurn({ ...START, turnId: 't-2', resumeSessionId: null });
    await tick();

    expect(h.queries.length).toBe(1);
  });

  test('ein nicht-null resumeSessionId laesst die laufende Query unberuehrt', async () => {
    const h = makeHarness();
    h.session.startTurn({ ...START, resumeSessionId: 'sess-a' });
    await tick();
    h.queries[0]?.push({ type: 'system', subtype: 'init', session_id: 'sess-a' });
    await tick();
    h.queries[0]?.push({ type: 'result', subtype: 'success', session_id: 'sess-a' });
    await tick();

    h.session.startTurn({ ...START, turnId: 't-2', resumeSessionId: 'sess-a' });
    await tick();

    expect(h.queries.length).toBe(1);
  });
});

/**
 * Der Host beendet seinen Stream beim Abbruch sofort und kann Millisekunden
 * später den nächsten Turn schicken (Watchdog-Retry, Steering, ein wartender
 * Turn hinter einem abgebrochenen Warmup). Früher blieb der Turn im Daemon
 * belegt, bis das SDK-result des abgebrochenen Turns eintraf: der Folge-Turn
 * lief in die Notwehr-Sperre, wurde abgewiesen und der Daemon neu gestartet.
 * Hing die Query (der Grund für den Abbruch), kam das result nie — der zweite
 * Versuch konnte nicht gelingen. Im Echt-VM-Test daemonTransport.msb war genau
 * das der jahrelang rote Fall „Folge-Turn nach Abbruch".
 */
describe('Folge-Turn direkt nach einem Abbruch', () => {
  test('wird nicht abgewiesen und läuft über dieselbe Query durch', async () => {
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();
    h.queries[0]!.push({
      type: 'system',
      subtype: 'init',
      session_id: 's-1',
    });
    await tick();

    h.session.interrupt('t-1');
    // KEIN tick, KEIN result dazwischen: der nächste Turn kommt sofort.
    h.session.startTurn({ ...START, turnId: 't-2', prompt: 'weiter', resumeSessionId: 's-1' });
    await tick();

    expect(h.emitted.filter((m) => m.kind === 'turn-rejected')).toEqual([]);
    expect(h.queries).toHaveLength(1);

    // Nachzügler des abgebrochenen Turns bis zu seinem result gehören nicht t-2.
    h.queries[0]!.push({
      type: 'assistant',
      message: { content: [{ type: 'text', text: 'ALT' }] },
    });
    h.queries[0]!.push({ type: 'result', subtype: 'error_during_execution', session_id: 's-1' });
    // Ab hier antwortet das SDK auf t-2.
    h.queries[0]!.push({ type: 'result', subtype: 'success', session_id: 's-1' });
    await tick();

    const t2 = eventsFor(h.emitted, 't-2');
    expect(JSON.stringify(t2)).not.toContain('ALT');
    expect(t2.at(-1)).toEqual({ type: 'turn-completed', sessionId: 's-1' });
  });

  test('ein Heilungsversuch (resumeSessionId: null) bekommt eine frische Query, auch ohne gemeldete Sitzung', async () => {
    // Watchdog-Fall: die Query hängt, bevor sie je eine Sitzung gemeldet hat.
    // Der Host bricht ab und startet den zweiten Versuch ohne Resume. Solange
    // das result des abgebrochenen Turns aussteht, ist die alte Query
    // zweifelhaft — der Versuch darf nicht in ihr landen.
    const h = makeHarness();
    h.session.startTurn(START);
    await tick();
    h.session.interrupt('t-1');
    h.session.startTurn({ ...START, turnId: 't-2', resumeSessionId: null });
    await tick();

    expect(h.emitted.filter((m) => m.kind === 'turn-rejected')).toEqual([]);
    expect(h.queries).toHaveLength(2);
    h.queries[1]!.push({ type: 'result', subtype: 'success', session_id: 's-2' });
    await tick();
    expect(eventsFor(h.emitted, 't-2').at(-1)).toEqual({
      type: 'turn-completed',
      sessionId: 's-2',
    });
  });

  test('bleibt das result des abgebrochenen Turns aus, wird die Query nach der Frist verworfen', async () => {
    const h = makeHarness({ interruptGraceMs: 20 });
    h.session.startTurn(START);
    await tick();
    h.queries[0]!.push({ type: 'system', subtype: 'init', session_id: 's-1' });
    await tick();
    h.session.interrupt('t-1');
    await Bun.sleep(40);

    // Der nächste Turn setzt auf einer frischen Query auf (mit Resume des Hosts).
    h.session.startTurn({ ...START, turnId: 't-2', resumeSessionId: 's-1' });
    await tick();
    expect(h.queries).toHaveLength(2);
    expect(h.queryParams[1]).toMatchObject({ resumeSessionId: 's-1' });
  });

  test('läuft beim Ablauf der Frist schon ein Folge-Turn in der stummen Query, wird er mit Fehler abgebrochen', async () => {
    // Sonst verschluckte die Nachzügler-Sperre seine komplette Antwort und er
    // hinge bis zum Watchdog des Hosts.
    const h = makeHarness({ interruptGraceMs: 20 });
    h.session.startTurn(START);
    await tick();
    h.queries[0]!.push({ type: 'system', subtype: 'init', session_id: 's-1' });
    await tick();
    h.session.interrupt('t-1');
    h.session.startTurn({ ...START, turnId: 't-2', resumeSessionId: 's-1' });
    await Bun.sleep(40);

    const t2 = eventsFor(h.emitted, 't-2');
    expect(t2.find((e) => e.type === 'error')).toBeDefined();
    expect(t2.at(-1)).toEqual({ type: 'turn-aborted' });
    // Danach ist der Daemon wieder frei.
    h.session.startTurn({ ...START, turnId: 't-3', resumeSessionId: 's-1' });
    await tick();
    expect(h.emitted.filter((m) => m.kind === 'turn-rejected')).toEqual([]);
    expect(h.queries).toHaveLength(2);
  });

  test('kommt das result rechtzeitig, bleibt die Query erhalten', async () => {
    const h = makeHarness({ interruptGraceMs: 20 });
    h.session.startTurn(START);
    await tick();
    h.session.interrupt('t-1');
    h.queries[0]!.push({ type: 'result', subtype: 'error_during_execution', session_id: 's-1' });
    await Bun.sleep(40);
    h.session.startTurn({ ...START, turnId: 't-2', resumeSessionId: 's-1' });
    await tick();
    expect(h.queries).toHaveLength(1);
  });
});

describe('DaemonSession — Datei-Anhänge', () => {
  const bild = {
    relativePath: 'b2/foto.png',
    name: 'foto.png',
    kind: 'png',
    mediaType: 'image/png',
    sizeBytes: 3,
    inline: true,
  };

  test('Pfad im Text, Inline-Bild als Bildblock — im selben Tick wie der Turn-Start', async () => {
    const gelesen: string[] = [];
    const h = makeHarness({
      uploadsDir: '/uploads',
      readFile: (path) => {
        gelesen.push(path);
        return new Uint8Array([1, 2, 3]);
      },
    });
    h.session.startTurn({ ...START, attachments: [bild] });
    await tick();

    expect(gelesen).toEqual(['/uploads/b2/foto.png']);
    const content = h.queries[0]?.promptMessages[0]?.message.content;
    expect(Array.isArray(content)).toBe(true);
    if (!Array.isArray(content)) return;
    expect(content[0]).toMatchObject({ type: 'text' });
    expect(JSON.stringify(content[0])).toContain('/uploads/b2/foto.png');
    expect(content[1]).toEqual({
      type: 'image',
      source: { type: 'base64', media_type: 'image/png', data: 'AQID' },
    });
  });

  test('nicht lesbares Bild: der Turn läuft mit dem Pfad weiter', async () => {
    const h = makeHarness({
      uploadsDir: '/uploads',
      readFile: () => {
        throw new Error('EACCES');
      },
    });
    h.session.startTurn({ ...START, attachments: [bild] });
    await tick();

    const content = h.queries[0]?.promptMessages[0]?.message.content;
    expect(typeof content).toBe('string');
    expect(content).toContain('/uploads/b2/foto.png');
    expect(eventsFor(h.emitted, START.turnId).some((e) => e.type === 'turn-aborted')).toBe(false);
  });

  test('ohne Anhänge bleibt der Inhalt der blosse Prompt', async () => {
    const h = makeHarness({ uploadsDir: '/uploads' });
    h.session.startTurn({ ...START });
    await tick();
    expect(h.queries[0]?.promptMessages[0]?.message.content).toBe('Baue eine Todo-App');
  });
});
