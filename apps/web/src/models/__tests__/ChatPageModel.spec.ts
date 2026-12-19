import { runInAction } from 'mobx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { gqlRequest } from '../../api/graphqlClient';
import type { Project } from '../../api/types';
import { makeAuthStore, makeProject, makeUser } from '../../__tests__/factories';
import { ChatPageModel, type PageLocation } from '../ChatPageModel';
import { ChatStore } from '../ChatStore';
import { ProjectsStore } from '../ProjectsStore';

vi.mock('../../api/graphqlClient', () => ({
  gqlRequest: vi.fn(),
}));

const mockGql = vi.mocked(gqlRequest);

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  closed = false;
  onerror: unknown = null;
  constructor(public readonly url: string) {
    FakeEventSource.instances.push(this);
  }
  addEventListener(): void {}
  close(): void {
    this.closed = true;
  }
}

const alice = makeUser({ id: 'u1', username: 'alice' });
const bob = makeUser({ id: 'u2', username: 'bob' });

/** Beantwortet jede Abfrage passend zum Query-Text und zeichnet die Aufrufe auf. */
function serveProjects(projects: Project[]): string[] {
  const calls: string[] = [];
  mockGql.mockImplementation(async (query: string) => {
    if (query.includes('EnterProject')) {
      calls.push('enter');
      return { enterProject: { id: 'p1' } };
    }
    if (query.includes('ChatState')) {
      calls.push('chat');
      return { chatMessages: [], turnActive: false };
    }
    calls.push('projects');
    return {
      projects,
      templates: [],
      agentModels: [{ id: 'claude-sonnet-5-5', label: 'Sonnet 5.5' }],
      previewGatewayPort: 4173,
      previewGatewayHttpsPort: null,
    };
  });
  return calls;
}

function makeModel(opts: { projects?: Project[]; location?: PageLocation } = {}): {
  model: ChatPageModel;
  projectsStore: ProjectsStore;
  chatStore: ChatStore;
  speech: { init: ReturnType<typeof vi.fn> };
} {
  const projectsStore = new ProjectsStore(makeAuthStore('alice'));
  runInAction(() => {
    projectsStore.projects = opts.projects ?? [];
  });
  const chatStore = new ChatStore();
  const speech = { init: vi.fn() };
  const location = opts.location ?? { hostname: 'mein-mac.local', protocol: 'http:' };
  const model = new ChatPageModel(projectsStore, chatStore, speech, () => location);
  return { model, projectsStore, chatStore, speech };
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('ChatPageModel', () => {
  beforeEach(() => {
    mockGql.mockReset();
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('scroll — der Liste folgen', () => {
    it('eine neue eigene Nachricht koppelt die Liste wieder ans Ende', async () => {
      serveProjects([makeProject({ id: 'p1', owner: alice })]);
      const { model, chatStore } = makeModel({
        projects: [makeProject({ id: 'p1', owner: alice })],
      });
      model.open('p1');
      await settle();
      model.scroll.onScroll({ scrollTop: 600, scrollHeight: 1000, clientHeight: 400 });
      model.scroll.onScroll({ scrollTop: 100, scrollHeight: 1000, clientHeight: 400 });
      expect(model.scroll.showJumpToEnd).toBe(true);

      runInAction(() => {
        chatStore.messages.push({
          id: 'm-user',
          projectId: 'p1',
          turnId: 't1',
          role: 'user',
          content: 'weiter',
          createdAt: new Date().toISOString(),
        });
      });

      expect(model.scroll.showJumpToEnd).toBe(false);
      model.close();
    });

    it('die Server-Bestätigung der eigenen Nachricht koppelt NICHT erneut an', async () => {
      // Regression (CI 2026-12-13): die optimistische Bubble wird durch die
      // Server-Fassung ersetzt — neue ID, aber keine neue Nachricht. Wer
      // dazwischen hochgescrollt hat, wurde wieder ans Ende gezogen.
      serveProjects([makeProject({ id: 'p1', owner: alice })]);
      const { model, chatStore } = makeModel({
        projects: [makeProject({ id: 'p1', owner: alice })],
      });
      model.open('p1');
      await settle();
      runInAction(() => {
        chatStore.projectId = 'p1';
        chatStore.messages.push({
          id: 'optimistic-0',
          projectId: 'p1',
          turnId: 'optimistic-0',
          role: 'user',
          content: 'weiter',
          createdAt: new Date().toISOString(),
        });
      });
      model.scroll.onScroll({ scrollTop: 600, scrollHeight: 1000, clientHeight: 400 });
      model.scroll.onScroll({ scrollTop: 100, scrollHeight: 1000, clientHeight: 400 });
      expect(model.scroll.showJumpToEnd).toBe(true);

      chatStore.applyEvent({
        message: {
          id: 'm-user',
          projectId: 'p1',
          turnId: 't1',
          role: 'user',
          content: 'weiter',
          createdAt: new Date().toISOString(),
        },
      } as Parameters<typeof chatStore.applyEvent>[0]);

      expect(chatStore.messages.map((m) => m.id)).toEqual(['m-user']);
      expect(model.scroll.showJumpToEnd).toBe(true);
      model.close();
    });

    it('Antworten des Agenten koppeln NICHT wieder an', async () => {
      serveProjects([makeProject({ id: 'p1', owner: alice })]);
      const { model, chatStore } = makeModel({
        projects: [makeProject({ id: 'p1', owner: alice })],
      });
      model.open('p1');
      await settle();
      model.scroll.onScroll({ scrollTop: 600, scrollHeight: 1000, clientHeight: 400 });
      model.scroll.onScroll({ scrollTop: 100, scrollHeight: 1000, clientHeight: 400 });

      runInAction(() => {
        chatStore.messages.push({
          id: 'm-agent',
          projectId: 'p1',
          turnId: 't1',
          role: 'assistant',
          content: 'Antwort',
          createdAt: new Date().toISOString(),
        });
      });

      expect(model.scroll.showJumpToEnd).toBe(true);
      model.close();
    });

    it('ein anderes Projekt startet wieder am Ende', async () => {
      serveProjects([makeProject({ id: 'p1', owner: alice })]);
      const { model } = makeModel({ projects: [makeProject({ id: 'p1', owner: alice })] });
      model.open('p1');
      model.scroll.onScroll({ scrollTop: 600, scrollHeight: 1000, clientHeight: 400 });
      model.scroll.onScroll({ scrollTop: 100, scrollHeight: 1000, clientHeight: 400 });

      model.open('p1');

      expect(model.scroll.following).toBe(true);
      model.close();
    });
  });

  describe('open/close — Lebenszyklus der Seite', () => {
    it('Projekt schon in der Liste: startet die Sandbox eager und verbindet den Chat', async () => {
      const calls = serveProjects([makeProject({ id: 'p1', owner: alice })]);
      const { model, chatStore, speech } = makeModel({
        projects: [makeProject({ id: 'p1', owner: alice })],
      });

      model.open('p1');
      await settle();

      expect(calls).toContain('enter');
      expect(calls).toContain('chat');
      expect(chatStore.projectId).toBe('p1');
      expect(speech.init).toHaveBeenCalledTimes(1);
      model.close();
    });

    it('leere Liste (Direktaufruf der URL): lädt erst, verbindet dann', async () => {
      const calls = serveProjects([makeProject({ id: 'p1', owner: alice })]);
      const { model, chatStore } = makeModel();

      model.open('p1');
      expect(chatStore.projectId).toBeNull();
      await settle();

      expect(calls[0]).toBe('projects');
      expect(calls).toContain('enter');
      expect(chatStore.projectId).toBe('p1');
      model.close();
    });

    it('unbekanntes Projekt: kein enterProject, kein Chat — aber der Hinweis „nicht gefunden"', async () => {
      const calls = serveProjects([]);
      const { model, chatStore } = makeModel();

      model.open('gibts-nicht');
      await settle();

      expect(calls).not.toContain('enter');
      expect(chatStore.projectId).toBeNull();
      expect(model.projectMissing).toBe(true);
      model.close();
    });

    it('close trennt den Chat und beendet das Polling', async () => {
      serveProjects([makeProject({ id: 'p1', owner: alice })]);
      const { model, chatStore, projectsStore } = makeModel({
        projects: [makeProject({ id: 'p1', owner: alice })],
      });
      model.open('p1');
      await settle();
      expect(projectsStore.pollTimer).not.toBeNull();

      model.close();

      expect(chatStore.projectId).toBeNull();
      expect(projectsStore.pollTimer).toBeNull();
      expect(FakeEventSource.instances.every((es) => es.closed)).toBe(true);
    });

    it('nach close reagiert das Modell nicht mehr auf die Projektliste', async () => {
      const calls = serveProjects([]);
      const { model, projectsStore } = makeModel();
      model.open('p1');
      await settle();
      model.close();
      calls.length = 0;

      runInAction(() => {
        projectsStore.projects = [makeProject({ id: 'p1', owner: alice })];
      });
      await settle();

      expect(calls).toEqual([]);
    });

    it('open verwirft einen Fehler der zuvor besuchten Seite', async () => {
      serveProjects([makeProject({ id: 'p1', owner: alice })]);
      const { model, projectsStore } = makeModel({
        projects: [makeProject({ id: 'p1', owner: alice })],
      });
      runInAction(() => {
        projectsStore.error = 'Alter Fehler aus der Übersicht';
      });

      model.open('p1');
      await settle();

      expect(projectsStore.error).toBeNull();
      model.close();
    });

    it('open blendet beide Spalten wieder ein (kein versteckter Chat beim Projektwechsel)', () => {
      serveProjects([]);
      const { model } = makeModel();
      model.toggleChatCollapsed();

      model.open('p1');

      expect(model.chatCollapsed).toBe(false);
      expect(model.previewCollapsed).toBe(false);
      model.close();
    });
  });

  describe('Ableitungen', () => {
    it('eigenes Projekt: Owner, schreibbar, Modellwahl sichtbar', async () => {
      serveProjects([makeProject({ id: 'p1', owner: alice })]);
      const { model } = makeModel({ projects: [makeProject({ id: 'p1', owner: alice })] });
      model.open('p1');
      await settle();

      expect(model.isOwner).toBe(true);
      expect(model.readOnly).toBe(false);
      expect(model.showModelSelect).toBe(true);
      model.close();
    });

    it('fremdes Projekt: Nur-Lese-Modus, keine Modellwahl', async () => {
      serveProjects([makeProject({ id: 'p1', owner: bob })]);
      const { model } = makeModel({ projects: [makeProject({ id: 'p1', owner: bob })] });
      model.open('p1');
      await settle();

      expect(model.isOwner).toBe(false);
      expect(model.readOnly).toBe(true);
      expect(model.showModelSelect).toBe(false);
      model.close();
    });

    it('Preview-URL zeigt aufs Gateway, sobald Sandbox läuft und Preview bereit ist', async () => {
      const running = makeProject({
        id: 'p1',
        owner: alice,
        sandboxStatus: 'running',
        previewStatus: 'ready',
      });
      serveProjects([running]);
      const { model } = makeModel({ projects: [running] });
      model.open('p1');
      await settle();

      expect(model.preview.showIframe).toBe(true);
      expect(model.preview.url).toBe('http://mein-mac.local:4173/p/p1/');
      model.close();
    });

    it('keine Preview-URL, solange die Sandbox nicht läuft (Gateway-Port wird zurückgehalten)', async () => {
      const stopped = makeProject({ id: 'p1', owner: alice, previewStatus: 'ready' });
      serveProjects([stopped]);
      const { model } = makeModel({ projects: [stopped] });
      model.open('p1');
      await settle();

      expect(model.preview.showIframe).toBe(false);
      model.close();
    });

    it('Speicheranzeige: zeigt den VM-Speicher der laufenden Sandbox', async () => {
      const gib = 1024 ** 3;
      const running = makeProject({
        id: 'p1',
        owner: alice,
        sandboxStatus: 'running',
        vmMemory: { totalBytes: 4 * gib, availableBytes: 3 * gib, usedBytes: gib },
      });
      serveProjects([running]);
      const { model } = makeModel({ projects: [running] });
      model.open('p1');
      await settle();

      expect(model.memory?.label).toBe('RAM 1,0 / 4,0 GiB');
      model.close();
    });

    it('Speicheranzeige: ohne laufende Sandbox keine Anzeige', async () => {
      const gib = 1024 ** 3;
      const stopped = makeProject({
        id: 'p1',
        owner: alice,
        sandboxStatus: 'stopping',
        vmMemory: { totalBytes: 4 * gib, availableBytes: 3 * gib, usedBytes: gib },
      });
      serveProjects([stopped]);
      const { model } = makeModel({ projects: [stopped] });
      model.open('p1');
      await settle();

      expect(model.memory).toBeNull();
      model.close();
    });

    it('workingLabel folgt dem Sandbox-Status des Projekts', async () => {
      const starting = makeProject({ id: 'p1', owner: alice, sandboxStatus: 'starting' });
      serveProjects([starting]);
      const { model } = makeModel({ projects: [starting] });
      model.open('p1');

      expect(model.workingLabel).toBe('MicroVM startet — Workspace wird vorbereitet …');
      model.close();
    });
  });

  describe('Spalten ein-/ausblenden', () => {
    it('Chat und Preview lassen sich einzeln togglen', () => {
      const { model } = makeModel();
      expect(model.chatCollapsed).toBe(false);
      model.toggleChatCollapsed();
      expect(model.chatCollapsed).toBe(true);
      model.toggleChatCollapsed();
      expect(model.chatCollapsed).toBe(false);

      model.togglePreviewCollapsed();
      expect(model.previewCollapsed).toBe(true);
      model.togglePreviewCollapsed();
      expect(model.previewCollapsed).toBe(false);
    });

    it('wechselseitig exklusiv — nie beide ausgeblendet (leerer Screen)', () => {
      const { model } = makeModel();
      model.toggleChatCollapsed();
      // Preview ausblenden hebt das Chat-Ausblenden auf.
      model.togglePreviewCollapsed();
      expect(model.previewCollapsed).toBe(true);
      expect(model.chatCollapsed).toBe(false);
      // Und umgekehrt.
      model.toggleChatCollapsed();
      expect(model.chatCollapsed).toBe(true);
      expect(model.previewCollapsed).toBe(false);
    });
  });
});

/**
 * B1/B11 (Härtung 2026-11): Zustände, die ein Projekt überleben, das es nicht
 * mehr gibt oder das schon verlassen ist.
 */
describe('Projekt verschwindet oder wird verlassen', () => {
  beforeEach(() => {
    mockGql.mockReset();
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
  });

  it('wird das offene Projekt gelöscht, verschwinden Turn-Anzeige und Zeilen', async () => {
    serveProjects([makeProject({ id: 'p1', owner: alice })]);
    const { model, projectsStore, chatStore } = makeModel({
      projects: [makeProject({ id: 'p1', owner: alice })],
    });
    model.open('p1');
    await settle();
    runInAction(() => {
      chatStore.turnActive = true;
    });

    // Ein anderer Tab (oder ein Admin) löscht das Projekt; der Poll liefert es nicht mehr.
    runInAction(() => {
      projectsStore.projects = [];
    });
    await settle();

    expect(chatStore.turnActive).toBe(false);
    expect(chatStore.projectId).toBeNull();
  });

  it('ein Fehler beim Betreten, der erst nach dem Verlassen der Seite eintrifft, landet nicht in der Übersicht', async () => {
    let ablehnen: (error: Error) => void = () => {};
    mockGql.mockImplementation(async (query: string) => {
      if (query.includes('EnterProject')) {
        return new Promise((_resolve, reject) => {
          ablehnen = reject;
        });
      }
      if (query.includes('ChatState')) return { chatMessages: [], turnActive: false };
      return {
        projects: [makeProject({ id: 'p1', owner: alice })],
        templates: [],
        agentModels: [],
        previewGatewayPort: 4173,
        previewGatewayHttpsPort: null,
      };
    });
    const { model, projectsStore } = makeModel({
      projects: [makeProject({ id: 'p1', owner: alice })],
    });
    model.open('p1');
    await settle();
    model.close();

    ablehnen(new Error('Sandbox-Start fehlgeschlagen'));
    await settle();

    expect(projectsStore.error).toBeNull();
  });
});
