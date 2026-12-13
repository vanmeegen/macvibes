import { buildUserContent, type TurnAttachment, type UserContent } from '../attachments';
import { agentEventsFromMessage } from '../sdkMessageMapping';
import type { AgentEvent } from '../events';
import type { DaemonToHostMessage } from './protocol';

/**
 * Nutzer-Nachricht im Streaming-Input-Format des Agent SDK. Nur die Felder,
 * die der Daemon tatsächlich befüllt.
 */
export interface SdkUserMessage {
  type: 'user';
  message: { role: 'user'; content: UserContent };
  parent_tool_use_id: null;
}

/** Das, was der Daemon von einer SDK-`query()` braucht (Test-Naht). */
export interface QueryHandle extends AsyncIterable<unknown> {
  /** Neuere SDKs liefern eine Quittung zurück; der Daemon wertet sie nicht aus. */
  interrupt(): Promise<unknown>;
}

export interface QueryParams {
  prompt: AsyncIterable<SdkUserMessage>;
  cwd: string;
  model: string;
  resumeSessionId: string | null;
}

/** Erzeugt eine langlebige SDK-Query (Produktion: `query()` aus dem Agent SDK). */
export type QueryFactory = (params: QueryParams) => QueryHandle;

export interface DaemonSessionConfig {
  createQuery: QueryFactory;
  /** Arbeitsverzeichnis des Agenten in der VM (gemounteter Workspace). */
  cwd: string;
  emit: (message: DaemonToHostMessage) => void;
  /** Wurzel der hochgeladenen Dateien (in der VM: UPLOADS_GUEST_DIR). */
  uploadsDir?: string;
  /** Liest ein Inline-Bild; fehlt die Naht, gibt es nur Pfade. */
  readFile?: (path: string) => Uint8Array;
  /**
   * Wie lange nach einem Abbruch auf das SDK-`result` des abgebrochenen Turns
   * gewartet wird, bevor die Query als stumm gilt und verworfen wird.
   */
  interruptGraceMs?: number;
}

/** Default für `interruptGraceMs`. */
const DEFAULT_INTERRUPT_GRACE_MS = 5_000;

export interface StartTurnParams {
  turnId: string;
  prompt: string;
  resumeSessionId: string | null;
  model: string;
  attachments?: readonly TurnAttachment[];
}

interface PushIterable<T> {
  iterable: AsyncIterable<T>;
  push(value: T): void;
  end(): void;
}

function createPushIterable<T>(): PushIterable<T> {
  const queue: T[] = [];
  let waiter: (() => void) | null = null;
  let ended = false;
  return {
    push(value: T): void {
      queue.push(value);
      waiter?.();
    },
    end(): void {
      ended = true;
      waiter?.();
    },
    iterable: {
      async *[Symbol.asyncIterator](): AsyncIterator<T> {
        for (;;) {
          while (queue.length > 0) {
            yield queue.shift() as T;
          }
          if (ended) return;
          await new Promise<void>((resolve) => {
            waiter = resolve;
          });
          waiter = null;
        }
      },
    },
  };
}

interface LiveQuery {
  handle: QueryHandle;
  model: string;
  input: PushIterable<SdkUserMessage>;
  /**
   * Hat diese Query schon eine Claude-Sitzung gemeldet? Entscheidet, ob ein
   * `resumeSessionId: null` des Hosts einen frischen Start verlangt (dann ja)
   * oder nur heisst „ich kenne noch keine Sitzung" (dann nein) — sonst risse
   * jeder Turn vor der ersten Sitzungsmeldung die Query ab.
   */
  sessionSeen: boolean;
}

/**
 * Kern des Agent-Daemons: hält EINE langlebige SDK-Query (Streaming-Input)
 * über beliebig viele Turns, mappt SDK-Messages auf AgentEvents (getaggt mit
 * der turnId) und bricht Turns per `interrupt()` sauber ab — kein Kill, keine
 * korrupte Session (docs/archiv/chatproblems.md #13).
 */
export class DaemonSession {
  private live: LiveQuery | null = null;
  private currentTurnId: string | null = null;
  private interrupted = false;
  /**
   * M3: Nach `abandonTurn` generiert die geteilte SDK-Query u. U. weiter
   * (interrupt() ist fire-and-forget). Alles, was sie bis zu ihrem nächsten
   * `result` liefert, gehört der AUFGEGEBENEN Generation — ohne diese Sperre
   * würden die Nachzügler dem nächsten Turn zugeschrieben (Alt-Text unter der
   * neuen Bubble, vorzeitiges turn-completed). Beide Generationen teilen sich
   * eine seriell verarbeitete Query, das `result` ist die Generationsgrenze.
   */
  private verwerfeBisResult = false;
  /** Wächter über das ausstehende `result` nach einem Abbruch. */
  private nachzueglerFrist: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly config: DaemonSessionConfig) {}

  startTurn(params: StartTurnParams): void {
    if (this.currentTurnId !== null) {
      // Der Host serialisiert Turns pro Projekt — das hier ist reine Notwehr.
      // Greift sie trotzdem, ist diese Sitzung verklemmt: die SDK-Query hängt,
      // ohne dass die Verbindung abgerissen wäre (sonst hätte `abandonTurn` den
      // Turn längst freigegeben). Herauszukommen ist nur über einen Neustart,
      // den ausschliesslich der Daemon selbst auslösen kann — deshalb wird die
      // Ablehnung als eigene Nachricht gemeldet, damit der Host ihn per
      // `shutdown` anfordern kann. Bewusst KEIN error-Event: was der Nutzer zu
      // sehen bekommt, entscheidet der Host nach dem Heilungsversuch.
      this.config.emit({ kind: 'turn-rejected', turnId: params.turnId });
      this.emitEvent(params.turnId, { type: 'turn-aborted' });
      return;
    }

    let resumeSessionId = params.resumeSessionId;
    // `resumeSessionId: null` heisst laut Protokoll „frischer Start" — die
    // Recovery-Politik liegt beim Host. chatService verlaesst sich darauf: nach
    // einem Haenger startet der zweite Versuch bewusst OHNE Resume, um eine
    // korrupte Sitzung zu heilen. Bisher verwarf der Daemon `live` nur bei
    // einem Modellwechsel; bei gleichem Modell landete der Heilungsversuch in
    // genau der haengenden Query, die er heilen sollte.
    //
    // Dasselbe gilt, solange das `result` eines abgebrochenen Turns aussteht
    // (`verwerfeBisResult`): die Query ist dann zweifelhaft — hing sie, bevor
    // sie je eine Sitzung meldete, landete der Heilungsversuch sonst doch in ihr.
    if (
      this.live !== null &&
      params.resumeSessionId === null &&
      (this.live.sessionSeen || this.verwerfeBisResult)
    ) {
      this.verwerfeLive();
    }
    if (this.live !== null && this.live.model !== params.model) {
      // Modellwechsel: Resume über Modellgrenzen hängt (agentModel.ts) —
      // Query beenden und frisch (ohne resume) starten.
      this.verwerfeLive();
      resumeSessionId = null;
    }

    if (this.live === null) {
      this.live = this.createLive(params.model, resumeSessionId);
    }

    this.currentTurnId = params.turnId;
    this.interrupted = false;
    this.live.input.push({
      type: 'user',
      message: { role: 'user', content: this.userContent(params) },
      parent_tool_use_id: null,
    });
  }

  private userContent(params: StartTurnParams): UserContent {
    const attachments = params.attachments ?? [];
    const { uploadsDir, readFile } = this.config;
    if (attachments.length === 0 || uploadsDir === undefined) return params.prompt;
    const read =
      readFile ??
      ((): Uint8Array => {
        throw new Error('kein Dateizugriff konfiguriert');
      });
    return buildUserContent(params.prompt, attachments, uploadsDir, read, (message) =>
      console.error(`Agent-Daemon: ${message}`),
    );
  }

  /**
   * Die Verbindung zum Host ist weg — den laufenden Turn aufgeben.
   *
   * Der Host synthetisiert bei einem Abriss selbst `turn-aborted` und beendet
   * den Turn; der Daemon erfuhr davon bisher nichts. Seine Query lief weiter
   * und `currentTurnId` blieb gesetzt, sodass die Notwehr-Sperre in `startTurn`
   * ab da JEDEN Folge-Turn abwies („es läuft bereits ein Turn") — bis die
   * verwaiste Query zufällig von selbst endete.
   *
   * Die SDK-Query bleibt bewusst am Leben: sie trägt den Sitzungskontext, und
   * der nächste Turn soll nahtlos darauf aufsetzen. Abgebrochen wird nur die
   * gerade laufende Arbeit — sonst generierte das SDK eine Antwort weiter, die
   * niemand mehr entgegennimmt, und der nächste Prompt liefe hinein.
   */
  abandonTurn(): void {
    if (this.currentTurnId === null) return;
    this.currentTurnId = null;
    if (this.live === null) return;
    this.interrupted = true;
    // Nachzügler der aufgegebenen Generation bis zu ihrem result verwerfen (M3).
    this.verwerfeBisResult = true;
    this.armiereNachzueglerFrist(this.live);
    this.live.handle.interrupt().catch((error: unknown) => {
      console.error('Agent-Daemon: interrupt() nach Verbindungsabbruch fehlgeschlagen:', error);
    });
  }

  /**
   * Der Host bricht den Turn ab (Stopp, Watchdog, Steering).
   *
   * Der Turn ist SOFORT frei, nicht erst beim SDK-`result` des abgebrochenen
   * Turns: der Host hat seinen Stream schon beendet und kann Millisekunden
   * später den nächsten Turn schicken. Früher lief der in die Notwehr-Sperre
   * von `startTurn` — und hing die Query (der Grund für den Abbruch), kam das
   * `result` nie, der zweite Versuch konnte also nie gelingen.
   *
   * Wie bei `abandonTurn` gehört alles, was die Query bis zu ihrem nächsten
   * `result` liefert, der abgebrochenen Generation (M3).
   */
  interrupt(turnId: string): void {
    if (this.currentTurnId !== turnId || this.live === null) return;
    this.currentTurnId = null;
    this.interrupted = true;
    this.verwerfeBisResult = true;
    this.armiereNachzueglerFrist(this.live);
    this.live.handle.interrupt().catch((error) => {
      // Der Host hat lokal bereits abgebrochen; hier nur Diagnose.
      console.error('Agent-Daemon: interrupt() fehlgeschlagen:', error);
    });
    this.emitEvent(turnId, { type: 'turn-aborted' });
  }

  /**
   * Netz unter der Nachzügler-Sperre: liefert das SDK nach `interrupt()` kein
   * `result` (hängende Query), verschluckte die Sperre den kompletten nächsten
   * Turn. Nach der Frist wird die Query deshalb verworfen; ein Turn, der dann
   * schon in ihr läuft, endet mit Fehler und der Host versucht es neu.
   */
  private armiereNachzueglerFrist(live: LiveQuery): void {
    this.raeumeNachzueglerFrist();
    const fristMs = this.config.interruptGraceMs ?? DEFAULT_INTERRUPT_GRACE_MS;
    const timer = setTimeout(() => {
      this.nachzueglerFrist = null;
      if (this.live !== live || !this.verwerfeBisResult) return;
      console.error(
        `Agent-Daemon: kein result ${fristMs} ms nach dem Abbruch — Query wird verworfen.`,
      );
      this.verwerfeLive();
      const turnId = this.currentTurnId;
      if (turnId === null) return;
      this.currentTurnId = null;
      this.interrupted = false;
      this.emitEvent(turnId, {
        type: 'error',
        message: 'Der Agent hat nach einem Abbruch nicht mehr reagiert.',
      });
      this.emitEvent(turnId, { type: 'turn-aborted' });
    }, fristMs);
    // Der Wächter darf den Daemon-Prozess nicht am Leben halten.
    (timer as { unref?: () => void }).unref?.();
    this.nachzueglerFrist = timer;
  }

  private raeumeNachzueglerFrist(): void {
    if (this.nachzueglerFrist === null) return;
    clearTimeout(this.nachzueglerFrist);
    this.nachzueglerFrist = null;
  }

  /**
   * Verwirft die laufende Query. `input.end()` schliesst nur den Eingabestrom;
   * eine mitten in der Generierung HÄNGENDE Query liefe ohne `interrupt()`
   * weiter und schriebe — parallel zur neuen Query — in denselben Workspace
   * (verschränkte Edits, halb angewandter Auto-Commit). Genau deshalb rufen auch
   * `abandonTurn` und `interrupt` das SDK-`interrupt()`.
   */
  private verwerfeLive(): void {
    if (this.live === null) return;
    const live = this.live;
    this.live = null;
    // Eine frische Query kann keine Nachzügler der alten Generation liefern —
    // `consume` filtert die verworfene Query bereits über `this.live === live`.
    this.verwerfeBisResult = false;
    this.raeumeNachzueglerFrist();
    live.input.end();
    live.handle.interrupt().catch((error: unknown) => {
      console.error('Agent-Daemon: interrupt() beim Verwerfen der Query fehlgeschlagen:', error);
    });
  }

  private createLive(model: string, resumeSessionId: string | null): LiveQuery {
    const input = createPushIterable<SdkUserMessage>();
    const handle = this.config.createQuery({
      prompt: input.iterable,
      cwd: this.config.cwd,
      model,
      resumeSessionId,
    });
    const live: LiveQuery = { handle, model, input, sessionSeen: false };
    void this.consume(live);
    return live;
  }

  /** Liest die SDK-Query bis zu ihrem Ende — über alle Turns hinweg. */
  private async consume(live: LiveQuery): Promise<void> {
    try {
      for await (const message of live.handle) {
        if (this.live === live) {
          this.handleMessage(message);
        }
      }
      this.handleQueryEnd(live, null);
    } catch (error) {
      this.handleQueryEnd(live, error);
    }
  }

  private handleMessage(message: unknown): void {
    // VOR dem "kein Turn"-Early-Return prüfen: die Generationsgrenze (result)
    // muss auch dann erkannt werden, wenn der nächste Turn noch nicht läuft —
    // sonst schluckte die Sperre später dessen echte Antwort (M3).
    if (this.verwerfeBisResult) {
      const istResult =
        typeof message === 'object' &&
        message !== null &&
        (message as { type?: unknown }).type === 'result';
      if (istResult) {
        this.verwerfeBisResult = false;
        this.raeumeNachzueglerFrist();
      }
      return; // Nachzügler der aufgegebenen Generation — still verwerfen.
    }

    const turnId = this.currentTurnId;
    if (turnId === null) return; // Nachzügler ohne aktiven Turn — verwerfen.

    for (const event of agentEventsFromMessage(message)) {
      // Nach einem Interrupt ist der error-result des SDK erwartet — kein
      // echter Fehler, den der Nutzer sehen müsste.
      if (this.interrupted && event.type === 'error') continue;
      if (event.type === 'session' && this.live !== null) this.live.sessionSeen = true;
      this.emitEvent(turnId, event);
      if (event.type === 'turn-completed' || event.type === 'turn-aborted') {
        this.currentTurnId = null;
        this.interrupted = false;
      }
    }
  }

  /** Query endete (still oder mit Fehler) — laufenden Turn sauber abbrechen. */
  private handleQueryEnd(live: LiveQuery, error: unknown): void {
    if (this.live !== live) return; // durch Modellwechsel ersetzt — irrelevant.
    this.live = null;
    // Die Query ist tot — es kann keine Nachzügler mehr geben; die Sperre darf
    // den Abbruch des laufenden Turns unten nicht überleben (M3).
    this.verwerfeBisResult = false;
    this.raeumeNachzueglerFrist();

    const turnId = this.currentTurnId;
    if (turnId === null) return;
    this.currentTurnId = null;

    if (error !== null && !this.interrupted) {
      this.emitEvent(turnId, {
        type: 'error',
        message: `Agent-SDK-Stream abgebrochen: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
    this.interrupted = false;
    this.emitEvent(turnId, { type: 'turn-aborted' });
  }

  private emitEvent(turnId: string, event: AgentEvent): void {
    this.config.emit({ kind: 'event', turnId, event });
  }
}
