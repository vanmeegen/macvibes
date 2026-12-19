import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import type { ChatMessage } from '../../api/types';
import { ChatStore } from '../ChatStore';

vi.mock('../../api/graphqlClient', () => ({
  gqlRequest: vi.fn(),
}));

import { gqlRequest } from '../../api/graphqlClient';

const gqlRequestMock = vi.mocked(gqlRequest);

function message(
  id: string,
  role: ChatMessage['role'],
  content: string,
  projectId = 'p1',
): ChatMessage {
  return {
    id,
    projectId,
    turnId: 't1',
    role,
    content,
    createdAt: '2026-07-03T12:00:00.000Z',
  };
}

/** Kontrollierbarer EventSource-Ersatz — zeichnet Instanzen und close() auf. */
class FakeEventSource {
  static instances: FakeEventSource[] = [];
  closed = false;
  onerror: ((err: unknown) => void) | null = null;

  constructor(public readonly url: string) {
    FakeEventSource.instances.push(this);
  }

  addEventListener(): void {}

  close(): void {
    this.closed = true;
  }

  static open(): FakeEventSource[] {
    return FakeEventSource.instances.filter((es) => !es.closed);
  }
}

describe('ChatStore', () => {
  beforeEach(() => {
    gqlRequestMock.mockReset();
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
  });

  describe('applyEvent', () => {
    it('hängt neue Nachrichten an und übernimmt turnActive', () => {
      const store = new ChatStore();
      store.projectId = 'p1';
      store.applyEvent({ message: message('m1', 'user', 'Hallo'), turnActive: true });
      expect(store.messages).toHaveLength(1);
      expect(store.turnActive).toBe(true);
    });

    it('schreibt Streaming-Deltas in die bestehende Zeile (kein Austausch des Objekts)', () => {
      // Nur die betroffene Bubble soll neu rendern — wird das Objekt ersetzt,
      // baut die Liste bei jedem Delta alle Elemente neu auf.
      const store = new ChatStore();
      store.projectId = 'p1';
      store.applyEvent({ message: message('m0', 'user', 'Hallo'), turnActive: true });
      store.applyEvent({ message: message('m1', 'assistant', 'Ec'), turnActive: true });
      const zeile = store.messages[1];
      store.applyEvent({ message: message('m1', 'assistant', 'Echo'), turnActive: true });
      expect(store.messages[1]).toBe(zeile);
      expect(zeile?.content).toBe('Echo');
    });

    it('ersetzt bestehende Nachrichten anhand der ID (Streaming-Deltas)', () => {
      const store = new ChatStore();
      store.projectId = 'p1';
      store.applyEvent({ message: message('m1', 'assistant', 'Ec'), turnActive: true });
      store.applyEvent({ message: message('m1', 'assistant', 'Echo: Hallo'), turnActive: false });
      expect(store.messages).toHaveLength(1);
      expect(store.messages[0]?.content).toBe('Echo: Hallo');
      expect(store.turnActive).toBe(false);
    });

    it('ignoriert Events fremder Projekte (Projekt-Trennung)', () => {
      const store = new ChatStore();
      store.projectId = 'p1';
      store.applyEvent({
        message: message('fremd-1', 'assistant', 'anderes Projekt', 'p2'),
        turnActive: true,
      });
      expect(store.messages).toHaveLength(0);
      expect(store.turnActive).toBe(false);
    });
  });

  describe('connect — saubere Projekt-Trennung (Race beim Projektwechsel)', () => {
    it('eine verspätete History-Antwort eines alten connect() überschreibt das neue Projekt nicht', async () => {
      // Projekt A: History-Query hängt (Server langsam).
      let resolveA: (v: unknown) => void = () => {};
      gqlRequestMock.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveA = resolve;
          }),
      );
      const store = new ChatStore();
      const connectA = store.connect('projekt-a');

      // Nutzer wechselt zu Projekt B — dessen History kommt sofort.
      gqlRequestMock.mockResolvedValueOnce({
        chatMessages: [message('b-1', 'assistant', 'Hallo aus B', 'projekt-b')],
        turnActive: false,
      });
      await store.connect('projekt-b');

      // Jetzt trudelt As Antwort ein — sie darf B nicht überschreiben.
      resolveA({
        chatMessages: [message('a-1', 'assistant', 'Hallo aus A', 'projekt-a')],
        turnActive: true,
      });
      await connectA;

      expect(store.projectId).toBe('projekt-b');
      expect(store.messages.map((m) => m.id)).toEqual(['b-1']);
      expect(store.turnActive).toBe(false);
    });

    it('ein veralteter connect() hinterlässt keine offene EventSource (SSE-Leak)', async () => {
      let resolveA: (v: unknown) => void = () => {};
      gqlRequestMock.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveA = resolve;
          }),
      );
      const store = new ChatStore();
      const connectA = store.connect('projekt-a');

      gqlRequestMock.mockResolvedValueOnce({ chatMessages: [], turnActive: false });
      await store.connect('projekt-b');

      resolveA({ chatMessages: [], turnActive: false });
      await connectA;

      // Genau EINE offene Verbindung — die von Projekt B.
      const open = FakeEventSource.open();
      expect(open).toHaveLength(1);
      expect(open[0]?.url).toContain('projekt-b');
    });

    it('abonniert chatEvents mit dem Projekt als GraphQL-VARIABLE (kein Einsetzen in den Query-Text)', async () => {
      gqlRequestMock.mockResolvedValueOnce({ chatMessages: [], turnActive: false });
      const store = new ChatStore();

      await store.connect('p"1');

      const params = new URL(FakeEventSource.open()[0]?.url ?? '', 'http://x').searchParams;
      expect(JSON.parse(params.get('variables') ?? '{}')).toEqual({ projectId: 'p"1' });
      expect(params.get('query')).toContain('subscription ChatEvents($projectId: ID!)');
      expect(params.get('query')).not.toContain('p"1');
      store.disconnect();
    });

    it('disconnect() entwertet einen laufenden connect() (StrictMode-Doppelmount)', async () => {
      let resolveA: (v: unknown) => void = () => {};
      gqlRequestMock.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveA = resolve;
          }),
      );
      const store = new ChatStore();
      const connectA = store.connect('projekt-a');
      store.disconnect();

      resolveA({
        chatMessages: [message('a-1', 'assistant', 'Hallo aus A', 'projekt-a')],
        turnActive: true,
      });
      await connectA;

      expect(store.messages).toHaveLength(0);
      expect(store.turnActive).toBe(false);
      expect(FakeEventSource.open()).toHaveLength(0);
    });
  });

  describe('send — sofortiges Feedback (Chat-UX)', () => {
    it('zeigt die eigene Nachricht SOFORT als Bubble, ohne auf den Server zu warten', async () => {
      // Mutation hängt (Server langsam) — die Bubble muss trotzdem sofort da sein.
      let resolveSend: (v: unknown) => void = () => {};
      gqlRequestMock.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveSend = resolve;
          }),
      );
      const store = new ChatStore();
      store.projectId = 'p1';
      store.setDraft('Bau mir was');

      const sending = store.send();
      // Noch KEIN Server-Roundtrip abgeschlossen:
      expect(store.messages).toHaveLength(1);
      expect(store.messages[0]?.role).toBe('user');
      expect(store.messages[0]?.content).toBe('Bau mir was');
      // Und der Turn gilt sofort als aktiv („Agent arbeitet"-Feedback).
      expect(store.turnActive).toBe(true);

      resolveSend({ sendMessage: true });
      await sending;
    });

    it('ersetzt die optimistische Bubble durch das Server-Event ohne Duplikat', async () => {
      gqlRequestMock.mockResolvedValue({ sendMessage: true });
      const store = new ChatStore();
      store.projectId = 'p1';
      store.setDraft('Hallo Agent');
      await store.send();
      expect(store.messages).toHaveLength(1);

      // Server broadcastet die persistierte User-Nachricht (echte ID).
      store.applyEvent({ message: message('srv-1', 'user', 'Hallo Agent'), turnActive: true });

      const userMessages = store.messages.filter((m) => m.role === 'user');
      expect(userMessages).toHaveLength(1);
      expect(userMessages[0]?.id).toBe('srv-1');
    });

    it('entfernt die optimistische Bubble und stellt den Entwurf wieder her, wenn das Senden scheitert', async () => {
      gqlRequestMock.mockRejectedValue(new Error('Netz weg'));
      const store = new ChatStore();
      store.projectId = 'p1';
      store.setDraft('Wichtig');
      await store.send();

      expect(store.messages.filter((m) => m.role === 'user')).toHaveLength(0);
      expect(store.draft).toBe('Wichtig');
      expect(store.turnActive).toBe(false);
    });
  });

  describe('send', () => {
    it('sendet den Entwurf als Mutation und leert das Eingabefeld', async () => {
      gqlRequestMock.mockResolvedValue({ sendMessage: true });
      const store = new ChatStore();
      store.projectId = 'p1';
      store.setDraft('  Hallo Agent  ');

      await store.send();

      expect(gqlRequestMock).toHaveBeenCalledTimes(1);
      const [, variables] = gqlRequestMock.mock.calls[0] ?? [];
      expect(variables).toEqual({ projectId: 'p1', text: 'Hallo Agent', interrupt: false });
      expect(store.draft).toBe('');
      expect(store.error).toBeNull();
    });

    it('reiht bei laufendem Turn standardmäßig EIN statt zu unterbrechen (langsame lokale Modelle)', async () => {
      gqlRequestMock.mockResolvedValue({ sendMessage: true });
      const store = new ChatStore();
      store.projectId = 'p1';
      store.turnActive = true;
      store.setDraft('Neue Anweisung');

      await store.send();

      const [, variables] = gqlRequestMock.mock.calls[0] ?? [];
      // Ein schnelles „weiter" darf den laufenden Turn NICHT killen — Abbruch
      // macht nur der explizite „Turn abbrechen"-Button.
      expect(variables).toMatchObject({ interrupt: false });
    });

    it('setzt interrupt=true bei laufendem Turn, wenn Steering aktiviert ist (Opt-in)', async () => {
      gqlRequestMock.mockResolvedValue({ sendMessage: true });
      const store = new ChatStore(true); // steerOnSend (VITE_MACVIBES_STEER_ON_SEND=true)
      store.projectId = 'p1';
      store.turnActive = true;
      store.setDraft('Neue Anweisung');

      await store.send();

      const [, variables] = gqlRequestMock.mock.calls[0] ?? [];
      expect(variables).toMatchObject({ interrupt: true });
    });

    it('ignoriert leere Entwürfe', async () => {
      const store = new ChatStore();
      store.projectId = 'p1';
      store.setDraft('   ');
      await store.send();
      expect(gqlRequestMock).not.toHaveBeenCalled();
    });

    it('zeigt Fehler an und stellt den Entwurf wieder her', async () => {
      gqlRequestMock.mockRejectedValue(
        new Error('Nur der Eigentümer kann mit diesem Projekt arbeiten'),
      );
      const store = new ChatStore();
      store.projectId = 'p1';
      store.setDraft('Hallo');

      await store.send();

      expect(store.error).toContain('Eigentümer');
      expect(store.draft).toBe('Hallo');
    });
  });

  describe('reconcile — Sicherheitsnetz gegen verpasstes Turn-Ende', () => {
    it('setzt turnActive auf false, wenn der Server keinen aktiven Turn meldet', async () => {
      gqlRequestMock.mockResolvedValue({ turnActive: false });
      const store = new ChatStore();
      store.projectId = 'p1';
      store.turnActive = true; // SSE-Endevent verpasst

      await store.reconcileTurnActive();

      expect(store.turnActive).toBe(false);
    });

    it('lässt turnActive true, solange der Server den Turn noch als aktiv meldet', async () => {
      gqlRequestMock.mockResolvedValue({ turnActive: true });
      const store = new ChatStore();
      store.projectId = 'p1';
      store.turnActive = true;

      await store.reconcileTurnActive();

      expect(store.turnActive).toBe(true);
    });
  });

  describe('stop', () => {
    it('ruft die stopTurn-Mutation auf', async () => {
      gqlRequestMock.mockResolvedValue({ stopTurn: true });
      const store = new ChatStore();
      store.projectId = 'p1';
      await store.stop();
      expect(gqlRequestMock).toHaveBeenCalledTimes(1);
      const [, variables] = gqlRequestMock.mock.calls[0] ?? [];
      expect(variables).toEqual({ projectId: 'p1' });
    });
  });

  describe('stop — sequenziert hinter einen laufenden Send (Server: „Stop ins Leere" ist No-op)', () => {
    it('schickt StopTurn erst ab, wenn der laufende SendMessage-Roundtrip fertig ist', async () => {
      // SendMessage hängt am Gate — der Roundtrip ist in-flight.
      let resolveSend: (v: unknown) => void = () => {};
      gqlRequestMock.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSend = resolve;
          }),
      );
      const store = new ChatStore();
      store.projectId = 'p1';
      store.setDraft('Bau mir was');
      const sending = store.send();

      gqlRequestMock.mockResolvedValueOnce({ stopTurn: true });
      const stopping = store.stop();

      // Microtasks abarbeiten lassen — StopTurn darf trotzdem NICHT raus sein,
      // solange SendMessage den Server noch nicht erreicht hat.
      await Promise.resolve();
      await Promise.resolve();
      expect(gqlRequestMock).toHaveBeenCalledTimes(1);
      expect(gqlRequestMock.mock.calls[0]?.[0]).toContain('SendMessage');

      // Gate öffnen: Send kommt an, DANACH geht StopTurn raus.
      resolveSend({ sendMessage: true });
      await sending;
      await stopping;
      expect(gqlRequestMock).toHaveBeenCalledTimes(2);
      expect(gqlRequestMock.mock.calls[1]?.[0]).toContain('StopTurn');
    });

    it('schickt StopTurn sofort, wenn kein Send in-flight ist (Regression)', () => {
      gqlRequestMock.mockResolvedValue({ stopTurn: true });
      const store = new ChatStore();
      store.projectId = 'p1';
      // Nicht awaiten: die Mutation muss bereits synchron abgeschickt sein.
      void store.stop();
      expect(gqlRequestMock).toHaveBeenCalledTimes(1);
      expect(gqlRequestMock.mock.calls[0]?.[0]).toContain('StopTurn');
    });

    it('wirft nicht und schickt StopTurn trotzdem, wenn der laufende Send scheitert', async () => {
      // Ein gescheiterter Send macht den Stop gegenstandslos — aber er darf
      // weder crashen noch verschluckt werden: der Server macht daraus
      // schlimmstenfalls ein No-op.
      let rejectSend: (err: unknown) => void = () => {};
      gqlRequestMock.mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            rejectSend = reject;
          }),
      );
      const store = new ChatStore();
      store.projectId = 'p1';
      store.setDraft('Wichtig');
      const sending = store.send();

      gqlRequestMock.mockResolvedValueOnce({ stopTurn: true });
      const stopping = store.stop();

      rejectSend(new Error('Netz weg'));
      await sending;
      await expect(stopping).resolves.toBeUndefined();

      const stopCalls = gqlRequestMock.mock.calls.filter(([query]) => query.includes('StopTurn'));
      expect(stopCalls).toHaveLength(1);
    });

    it('wartet bei mehreren schnellen Sends auf den ZULETZT gestarteten', async () => {
      const sendResolvers: Array<(v: unknown) => void> = [];
      gqlRequestMock.mockImplementation((query) => {
        if (query.includes('SendMessage')) {
          return new Promise((resolve) => {
            sendResolvers.push(resolve);
          });
        }
        return Promise.resolve({ stopTurn: true });
      });
      const store = new ChatStore();
      store.projectId = 'p1';
      store.setDraft('erste');
      const send1 = store.send();
      store.setDraft('zweite');
      const send2 = store.send();

      const stopping = store.stop();

      // Nur der ERSTE Send wird fertig — der zweite ist noch in-flight,
      // StopTurn muss weiter warten.
      sendResolvers[0]?.({ sendMessage: true });
      await send1;
      await Promise.resolve();
      expect(gqlRequestMock.mock.calls.filter(([q]) => q.includes('StopTurn'))).toHaveLength(0);

      sendResolvers[1]?.({ sendMessage: true });
      await send2;
      await stopping;
      const calls = gqlRequestMock.mock.calls.map(([q]) =>
        q.includes('StopTurn') ? 'stop' : 'send',
      );
      expect(calls).toEqual(['send', 'send', 'stop']);
    });
  });
});

describe('Ableitungen für die Eingabezeile und die „arbeitet"-Bubble', () => {
  it('canSend: nur mit nicht-leerem Entwurf', () => {
    const store = new ChatStore();
    expect(store.canSend).toBe(false);
    store.setDraft('   ');
    expect(store.canSend).toBe(false);
    store.setDraft('Bau mir was');
    expect(store.canSend).toBe(true);
  });

  it('showWorkingIndicator: Turn läuft und der Agent streamt noch nichts Sichtbares', () => {
    const store = new ChatStore();
    store.projectId = 'p1';
    expect(store.showWorkingIndicator).toBe(false);

    store.applyEvent({ message: message('m1', 'user', 'Hallo'), turnActive: true });
    expect(store.showWorkingIndicator).toBe(true);

    store.applyEvent({ message: message('m2', 'tool', 'Read'), turnActive: true });
    expect(store.showWorkingIndicator).toBe(true);

    store.applyEvent({ message: message('m3', 'thinking', '…'), turnActive: true });
    expect(store.showWorkingIndicator).toBe(false);

    store.applyEvent({ message: message('m4', 'assistant', 'Fertig'), turnActive: true });
    expect(store.showWorkingIndicator).toBe(false);

    store.applyEvent({ message: message('m5', 'tool', 'Write'), turnActive: false });
    expect(store.showWorkingIndicator).toBe(false);
  });

  describe('Datei-Anhänge', () => {
    const anhang = {
      id: 'a1',
      name: 'Bericht.pdf',
      kind: 'pdf',
      mediaType: 'application/pdf',
      sizeBytes: 10,
      width: null,
      height: null,
    };

    it('sendet die bereiten Anhänge mit und zeigt sie an der eigenen Bubble', async () => {
      const store = new ChatStore();
      store.projectId = 'p1';
      store.attachments.restore([anhang]);
      store.setDraft('Fasse zusammen');
      gqlRequestMock.mockResolvedValueOnce({ sendMessage: true });

      await store.send();

      expect(gqlRequestMock.mock.calls[0]?.[1]).toMatchObject({
        text: 'Fasse zusammen',
        attachmentIds: ['a1'],
      });
      expect(store.messages[0]?.attachments).toEqual([anhang]);
      expect(store.attachments.items).toEqual([]);
    });

    it('nur Anhang, kein Text: sendbar, mit Standardsatz', async () => {
      const store = new ChatStore();
      store.projectId = 'p1';
      expect(store.canSend).toBe(false);
      store.attachments.restore([anhang]);
      expect(store.canSend).toBe(true);
      gqlRequestMock.mockResolvedValueOnce({ sendMessage: true });

      await store.send();

      expect(gqlRequestMock.mock.calls[0]?.[1]).toMatchObject({
        text: 'Bitte sieh dir die angehängten Dateien an.',
        attachmentIds: ['a1'],
      });
    });

    it('scheitert das Senden, kommen Text UND Anhänge zurück ins Eingabefeld', async () => {
      const store = new ChatStore();
      store.projectId = 'p1';
      store.attachments.restore([anhang]);
      store.setDraft('Fasse zusammen');
      gqlRequestMock.mockRejectedValueOnce(
        new Error('Mindestens ein Anhang ist nicht mehr verfügbar'),
      );
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      await store.send();
      errorSpy.mockRestore();

      expect(store.draft).toBe('Fasse zusammen');
      expect(store.attachments.ready).toEqual([anhang]);
      expect(store.messages).toEqual([]);
      expect(store.error).toContain('nicht mehr verfügbar');
    });

    it('ohne Anhänge bleibt der Aufruf wie bisher (kein attachmentIds-Feld)', async () => {
      const store = new ChatStore();
      store.projectId = 'p1';
      store.setDraft('hallo');
      gqlRequestMock.mockResolvedValueOnce({ sendMessage: true });
      await store.send();
      expect(gqlRequestMock.mock.calls[0]?.[1]).toEqual({
        projectId: 'p1',
        text: 'hallo',
        interrupt: false,
      });
    });
  });
});
