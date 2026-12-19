import { runInAction } from 'mobx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { gqlRequest } from '../../api/graphqlClient';
import type { Project } from '../../api/types';
import { makeAuthStore, makeProject, makeTemplate, makeUser } from '../../__tests__/factories';
import { PROJECT_FILTER_STORAGE_KEY, ProjectsStore } from '../ProjectsStore';

vi.mock('../../api/graphqlClient', () => ({
  gqlRequest: vi.fn(),
}));

const mockGql = vi.mocked(gqlRequest);

const templates = [makeTemplate()];

describe('ProjectsStore', () => {
  beforeEach(() => {
    mockGql.mockReset();
    window.localStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  describe('Filter-Persistenz', () => {
    it('verwendet "mine" als Default, wenn localStorage leer ist', () => {
      const store = new ProjectsStore(makeAuthStore('alice'));
      expect(store.filter).toBe('mine');
    });

    it('liest einen gespeicherten Filter aus localStorage', () => {
      window.localStorage.setItem(PROJECT_FILTER_STORAGE_KEY, 'all');
      const store = new ProjectsStore(makeAuthStore('alice'));
      expect(store.filter).toBe('all');
    });

    it('ignoriert ungültige Werte in localStorage', () => {
      window.localStorage.setItem(PROJECT_FILTER_STORAGE_KEY, 'quatsch');
      const store = new ProjectsStore(makeAuthStore('alice'));
      expect(store.filter).toBe('mine');
    });

    it('persistiert setFilter in localStorage', () => {
      const store = new ProjectsStore(makeAuthStore('alice'));
      store.setFilter('all');
      expect(store.filter).toBe('all');
      expect(window.localStorage.getItem(PROJECT_FILTER_STORAGE_KEY)).toBe('all');
    });
  });

  describe('visibleProjects', () => {
    it('zeigt bei Filter "mine" nur eigene Projekte', () => {
      const store = new ProjectsStore(makeAuthStore('alice'));
      runInAction(() => {
        store.projects = [
          makeProject({
            id: 'p1',
            owner: makeUser({ role: 'admin' }),
          }),
          makeProject({
            id: 'p2',
            owner: makeUser({ id: 'u2', username: 'bob' }),
          }),
        ];
      });

      store.setFilter('mine');
      expect(store.visibleProjects.map((p) => p.id)).toEqual(['p1']);
    });

    it('zeigt bei Filter "all" alle Projekte', () => {
      const store = new ProjectsStore(makeAuthStore('alice'));
      runInAction(() => {
        store.projects = [
          makeProject({
            id: 'p1',
            owner: makeUser({ role: 'admin' }),
          }),
          makeProject({
            id: 'p2',
            owner: makeUser({ id: 'u2', username: 'bob' }),
          }),
        ];
      });

      store.setFilter('all');
      expect(store.visibleProjects.map((p) => p.id)).toEqual(['p1', 'p2']);
    });

    it('zeigt bei Filter "mine" ohne angemeldeten Benutzer keine Projekte', () => {
      const store = new ProjectsStore(makeAuthStore(null));
      runInAction(() => {
        store.projects = [makeProject({ id: 'p1' })];
      });

      store.setFilter('mine');
      expect(store.visibleProjects).toEqual([]);
    });
  });

  describe('load', () => {
    it('lädt Projekte und Templates', async () => {
      const projects = [makeProject({ id: 'p1' })];
      mockGql.mockResolvedValueOnce({ projects, templates });
      const store = new ProjectsStore(makeAuthStore('alice'));

      await store.load();

      expect(store.projects).toEqual(projects);
      expect(store.templates).toEqual(templates);
      expect(store.loading).toBe(false);
      expect(store.error).toBeNull();
    });

    it('speichert die Fehlermeldung bei Misserfolg', async () => {
      mockGql.mockRejectedValueOnce(new Error('Nicht angemeldet'));
      const store = new ProjectsStore(makeAuthStore('alice'));

      await store.load();

      expect(store.projects).toEqual([]);
      expect(store.error).toBe('Nicht angemeldet');
      expect(store.loading).toBe(false);
    });
  });

  describe('deleteProject', () => {
    it('entfernt das Projekt aus der Liste bei Erfolg', async () => {
      const store = new ProjectsStore(makeAuthStore('alice'));
      runInAction(() => {
        store.projects = [makeProject({ id: 'p1' }), makeProject({ id: 'p2' })];
      });
      mockGql.mockResolvedValueOnce({ deleteProject: true });

      const ok = await store.deleteProject('p1');

      expect(ok).toBe(true);
      expect(store.projects.map((p) => p.id)).toEqual(['p2']);
      expect(mockGql).toHaveBeenCalledWith(expect.stringContaining('deleteProject'), { id: 'p1' });
    });

    it('speichert die Fehlermeldung und behält die Liste bei Misserfolg', async () => {
      const store = new ProjectsStore(makeAuthStore('alice'));
      runInAction(() => {
        store.projects = [makeProject({ id: 'p1' })];
      });
      mockGql.mockRejectedValueOnce(new Error('Nur der Besitzer darf löschen'));

      const ok = await store.deleteProject('p1');

      expect(ok).toBe(false);
      expect(store.projects.map((p) => p.id)).toEqual(['p1']);
      expect(store.error).toBe('Nur der Besitzer darf löschen');
    });

    it('confirmDelete löscht das per requestDelete vorgemerkte Projekt', async () => {
      const store = new ProjectsStore(makeAuthStore('alice'));
      runInAction(() => {
        store.projects = [makeProject({ id: 'p1' })];
      });
      mockGql.mockResolvedValueOnce({ deleteProject: true });

      store.requestDelete('p1');
      expect(store.pendingDeleteProject?.id).toBe('p1');

      const ok = await store.confirmDelete();

      expect(ok).toBe(true);
      expect(store.pendingDeleteId).toBeNull();
      expect(store.projects).toEqual([]);
    });
  });
});

describe('copyProject („Kopieren und Anpassen" — für JEDEN User)', () => {
  beforeEach(() => {
    mockGql.mockReset();
    window.localStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  function storeWithForeignProject(): ProjectsStore {
    const store = new ProjectsStore(makeAuthStore('alice'));
    runInAction(() => {
      store.projects = [
        makeProject({
          id: 'p-bob',
          name: 'Bobs Dashboard',
          owner: makeUser({ id: 'u2', username: 'bob' }),
        }),
      ];
    });
    return store;
  }

  it('requestCopy öffnet den Dialog mit Namensvorschlag „<Name> Kopie"', () => {
    const store = storeWithForeignProject();
    store.requestCopy('p-bob');
    expect(store.pendingCopyProject?.id).toBe('p-bob');
    expect(store.copyDialog.name).toBe('Bobs Dashboard Kopie');
  });

  it('confirmCopy ruft die Mutation, hängt das neue Projekt an und liefert dessen ID', async () => {
    const store = storeWithForeignProject();
    store.requestCopy('p-bob');
    store.copyDialog.setName('Mein Fork');
    const created = makeProject({ id: 'p-neu', name: 'Mein Fork' });
    mockGql.mockResolvedValueOnce({ copyProject: created });

    const newId = await store.confirmCopy();

    expect(newId).toBe('p-neu');
    expect(store.projects.map((p) => p.id)).toContain('p-neu');
    expect(store.pendingCopyProject).toBeNull();
    expect(mockGql).toHaveBeenCalledWith(expect.stringContaining('copyProject'), {
      sourceId: 'p-bob',
      name: 'Mein Fork',
    });
  });

  it('lässt den Dialog bei Server-Fehler offen (Name korrigierbar)', async () => {
    const store = storeWithForeignProject();
    store.requestCopy('p-bob');
    store.copyDialog.setName('Doppelt');
    mockGql.mockRejectedValueOnce(new Error('Du hast bereits ein Projekt namens „Doppelt"'));

    const newId = await store.confirmCopy();

    expect(newId).toBeNull();
    expect(store.pendingCopyProject?.id).toBe('p-bob');
    expect(store.copyDialog.error).toContain('bereits ein Projekt');
  });
});

describe('canManage — Kartenmenü für Eigentümer und Admins', () => {
  const foreignProject = makeProject({
    id: 'p-bob',
    owner: makeUser({ id: 'u2', username: 'bob' }),
  });

  it('erlaubt normalen Usern nur eigene Projekte', () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    expect(store.canManage(makeProject({ id: 'p-alice' }))).toBe(true);
    expect(store.canManage(foreignProject)).toBe(false);
  });

  it('erlaubt Admins auch fremde Projekte', () => {
    const authStore = makeAuthStore('alice');
    runInAction(() => {
      if (authStore.currentUser) {
        authStore.currentUser.role = 'admin';
      }
    });
    const store = new ProjectsStore(authStore);
    expect(store.canManage(foreignProject)).toBe(true);
  });
});

describe('renameProject (Menü auf der Projektkarte)', () => {
  beforeEach(() => {
    mockGql.mockReset();
    window.localStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  function storeWithProjects(): ProjectsStore {
    const store = new ProjectsStore(makeAuthStore('alice'));
    runInAction(() => {
      store.projects = [
        makeProject({ id: 'p1', name: 'Altes Projekt' }),
        makeProject({ id: 'p2', name: 'Zweites Projekt' }),
      ];
    });
    return store;
  }

  it('requestRename öffnet den Dialog und füllt den aktuellen Namen vor', () => {
    const store = storeWithProjects();
    store.requestRename('p1');
    expect(store.pendingRenameProject?.id).toBe('p1');
    expect(store.renameDialog.name).toBe('Altes Projekt');
  });

  it('renameDialog.cancel schließt den Dialog', () => {
    const store = storeWithProjects();
    store.requestRename('p1');
    store.renameDialog.cancel();
    expect(store.pendingRenameProject).toBeNull();
  });

  it('renameDialog.canConfirm ist bei leerem/weißem Namen false', () => {
    const store = storeWithProjects();
    store.requestRename('p1');
    store.renameDialog.setName('   ');
    expect(store.renameDialog.canConfirm).toBe(false);
    store.renameDialog.setName('Neuer Name');
    expect(store.renameDialog.canConfirm).toBe(true);
  });

  it('confirmRename ruft die Mutation, übernimmt den Namen und schließt den Dialog', async () => {
    const store = storeWithProjects();
    store.requestRename('p1');
    store.renameDialog.setName('Neuer Name');
    mockGql.mockResolvedValueOnce({ renameProject: { id: 'p1', name: 'Neuer Name' } });

    const ok = await store.confirmRename();

    expect(ok).toBe(true);
    expect(store.projects[0]?.name).toBe('Neuer Name');
    expect(store.pendingRenameProject).toBeNull();
    expect(mockGql).toHaveBeenCalledWith(expect.stringContaining('renameProject'), {
      id: 'p1',
      name: 'Neuer Name',
    });
  });

  it('lässt den Dialog bei Server-Fehler offen und zeigt den Fehler dort an', async () => {
    const store = storeWithProjects();
    store.requestRename('p1');
    store.renameDialog.setName('Zweites Projekt');
    mockGql.mockRejectedValueOnce(
      new Error('Du hast bereits ein Projekt namens „Zweites Projekt"'),
    );

    const ok = await store.confirmRename();

    expect(ok).toBe(false);
    expect(store.pendingRenameProject?.id).toBe('p1');
    expect(store.renameDialog.error).toContain('bereits ein Projekt');
    expect(store.projects[0]?.name).toBe('Altes Projekt');
  });

  it('renameDialog.setName löscht einen alten Fehler', async () => {
    const store = storeWithProjects();
    store.requestRename('p1');
    mockGql.mockRejectedValueOnce(new Error('Kaputt'));
    await store.confirmRename();
    expect(store.renameDialog.error).toBe('Kaputt');
    store.renameDialog.setName('Anders');
    expect(store.renameDialog.error).toBeNull();
  });
});

describe('Modellwahl pro Projekt (Dropdown im Chat)', () => {
  beforeEach(() => {
    mockGql.mockReset();
    window.localStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  function storeWithProject(): ProjectsStore {
    const store = new ProjectsStore(makeAuthStore('alice'));
    runInAction(() => {
      store.projects = [makeProject({ id: 'p1' })];
    });
    return store;
  }

  it('setProjectModel ruft die Mutation und übernimmt das neue Modell', async () => {
    const store = storeWithProject();
    mockGql.mockResolvedValueOnce({
      setProjectModel: { id: 'p1', agentModel: 'qwen3.6-coder' },
    });
    const ok = await store.setProjectModel('p1', 'qwen3.6-coder');
    expect(ok).toBe(true);
    expect(store.projects[0]?.agentModel).toBe('qwen3.6-coder');
    expect(mockGql).toHaveBeenCalledWith(expect.stringContaining('setProjectModel'), {
      projectId: 'p1',
      model: 'qwen3.6-coder',
    });
  });

  it('rollt bei Server-Fehler zurück und meldet den Fehler', async () => {
    const store = storeWithProject();
    mockGql.mockRejectedValueOnce(new Error('Unbekanntes Modell "gpt-5"'));
    const ok = await store.setProjectModel('p1', 'gpt-5');
    expect(ok).toBe(false);
    expect(store.projects[0]?.agentModel).toBe('claude-sonnet-5-5');
    expect(store.error).toContain('Unbekanntes Modell');
  });

  it('load lädt den Modellkatalog (agentModels) mit', async () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    mockGql.mockResolvedValueOnce({
      projects: [],
      templates,
      previewGatewayPort: 4173,
      agentModels: [
        { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5' },
        { id: 'qwen3.6-coder', label: 'Qwen 27B (lokal)' },
      ],
    });
    await store.load();
    expect(store.agentModels.map((m) => m.id)).toEqual(['claude-sonnet-5-5', 'qwen3.6-coder']);
  });
});

/**
 * H11, dritter Anlauf: Der Betrachter-Refcount des Servers haengt jetzt an der
 * LEBENSDAUER der chatEvents-Subscription (ChatStore). Der Client schickt
 * KEINE viewerId mehr mit, und es gibt kein leaveProject: das verlaessliche
 * "Betrachter ist gegangen"-Signal ist das Ende der Subscription (Tab zu,
 * Reload, Netzabriss) — eine Mutation, die bei Reload/Crash nie kommt, war es
 * nie.
 */
describe('enterProject: Eager-Start ohne Betrachter-Kennung', () => {
  it('schickt nur die Projekt-ID — keine viewerId', async () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    const variablen: Array<Record<string, unknown>> = [];
    vi.mocked(gqlRequest).mockImplementation((_query: string, vars?: Record<string, unknown>) => {
      if (vars !== undefined) variablen.push(vars);
      return Promise.resolve({ projects: [], templates: [], agentModels: [] } as never);
    });

    await store.enterProject('p1');

    expect(variablen.some((v) => 'viewerId' in v)).toBe(false);
    expect(variablen[0]).toEqual({ id: 'p1' });
  });

  it('ein alter Fehler klebt nicht: die nächste Aktion räumt ihn weg', async () => {
    // Vorher blieb z. B. ein setProjectModel-Fehler dauerhaft über der
    // Chat-Seite stehen, weil nur load() und deleteProject() ihn löschten.
    const store = new ProjectsStore(makeAuthStore('alice'));
    runInAction(() => {
      store.error = 'Alter Fehler';
    });
    vi.mocked(gqlRequest).mockResolvedValue({ projects: [], templates: [], agentModels: [] });

    await store.enterProject('p1');

    expect(store.error).toBeNull();
  });

  it('clearError verwirft die Fehlermeldung (Seitenwechsel)', () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    runInAction(() => {
      store.error = 'Alter Fehler';
    });

    store.clearError();

    expect(store.error).toBeNull();
  });

  it('der Store kennt kein leaveProject mehr — Abmelden ist Subscription-Sache', () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    expect('leaveProject' in store).toBe(false);
  });
});

describe('Status-Polling: unveränderte Antworten lösen kein Neu-Rendern aus', () => {
  const payload = (overrides: Partial<Project> = {}) => ({
    projects: [makeProject({ id: 'p1', name: 'Eins', ...overrides })],
    templates,
    previewGatewayPort: 4173,
    previewGatewayHttpsPort: null,
    agentModels: [{ id: 'claude-sonnet-5-5', label: 'Sonnet 5.5' }],
  });

  beforeEach(() => {
    mockGql.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('behält bei identischer Antwort dieselben Objekte (kein Austausch der Liste)', async () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    mockGql.mockResolvedValueOnce(payload());
    await store.load();
    const liste = store.projects;
    const projekt = store.projects[0];
    const vorlagen = store.templates;
    const modelle = store.agentModels;

    // Jeder Tick liefert frisch geparste, inhaltsgleiche Objekte.
    mockGql.mockResolvedValueOnce(payload());
    await store.refresh();

    expect(store.projects).toBe(liste);
    expect(store.projects[0]).toBe(projekt);
    expect(store.templates).toBe(vorlagen);
    expect(store.agentModels).toBe(modelle);
  });

  it('übernimmt eine geänderte Antwort', async () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    mockGql.mockResolvedValueOnce(payload());
    await store.load();
    const vorlagen = store.templates;

    mockGql.mockResolvedValueOnce(payload({ sandboxStatus: 'running' }));
    await store.refresh();

    expect(store.projects[0]?.sandboxStatus).toBe('running');
    // Nur das Geänderte wird getauscht — die Vorlagen bleiben dieselben.
    expect(store.templates).toBe(vorlagen);
  });

  it('übernimmt den Server-Stand auch nach einer lokalen Änderung', async () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    mockGql.mockResolvedValueOnce(payload());
    await store.load();
    runInAction(() => {
      const projekt = store.projects[0];
      if (projekt) projekt.name = 'Lokal geändert';
    });

    mockGql.mockResolvedValueOnce(payload());
    await store.refresh();

    expect(store.projects[0]?.name).toBe('Eins');
  });
});

describe('Status-Polling pausiert im versteckten Tab', () => {
  const setHidden = (hidden: boolean): void => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  beforeEach(() => {
    mockGql.mockReset();
    mockGql.mockResolvedValue({
      projects: [],
      templates: [],
      previewGatewayPort: 4173,
      previewGatewayHttpsPort: null,
      agentModels: [],
    });
    vi.useFakeTimers();
  });

  afterEach(() => {
    setHidden(false);
    vi.useRealTimers();
  });

  it('fragt nicht ab, solange der Tab versteckt ist', () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    store.startPolling(1000);
    setHidden(true);
    vi.advanceTimersByTime(5000);
    expect(mockGql).not.toHaveBeenCalled();
    store.stopPolling();
  });

  it('lädt sofort nach, wenn der Tab wieder sichtbar wird', () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    store.startPolling(1000);
    setHidden(true);
    vi.advanceTimersByTime(5000);
    setHidden(false);
    expect(mockGql).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(mockGql).toHaveBeenCalledTimes(2);
    store.stopPolling();
  });

  it('ein zweites startPolling ersetzt das Intervall (Seitenwechsel Übersicht → Chat)', () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    store.startPolling(2000);
    store.startPolling(1000);
    vi.advanceTimersByTime(1000);
    expect(mockGql).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    // Liefe das alte 2-s-Intervall weiter, wären es hier drei Abfragen.
    expect(mockGql).toHaveBeenCalledTimes(2);
    store.stopPolling();
  });

  it('das Stoppen eines abgelösten Pollings beendet das neue nicht (Übersicht räumt NACH dem Chat-Start auf)', () => {
    // React führt das passive Aufräumen der verlassenen Übersicht erst aus,
    // nachdem die Chat-Seite ihr Polling (im Layout-Effekt) gestartet hat.
    const store = new ProjectsStore(makeAuthStore('alice'));
    const stopOverview = store.startPolling(2000);
    const stopChat = store.startPolling(1000);
    stopOverview();

    vi.advanceTimersByTime(1000);
    expect(mockGql).toHaveBeenCalledTimes(1);

    stopChat();
    vi.advanceTimersByTime(3000);
    expect(mockGql).toHaveBeenCalledTimes(1);
  });

  it('reagiert nach stopPolling nicht mehr auf Sichtbarkeitswechsel', () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    store.startPolling(1000);
    store.stopPolling();
    setHidden(true);
    setHidden(false);
    expect(mockGql).not.toHaveBeenCalled();
  });
});

describe('Lade-Fehler heilt sich mit dem nächsten erfolgreichen Abruf', () => {
  it('ein Fehler aus load() verschwindet, sobald das Polling wieder Daten bekommt', async () => {
    // Vorher klebte das Banner dauerhaft: refresh() ließ `error` unangetastet,
    // auch wenn die Daten längst wieder kamen.
    const store = new ProjectsStore(makeAuthStore('alice'));
    mockGql.mockRejectedValueOnce(new Error('Server kurz weg'));
    await store.load();
    expect(store.error).not.toBeNull();

    mockGql.mockResolvedValueOnce({
      projects: [],
      templates: [],
      agentModels: [],
      previewGatewayPort: 4173,
      previewGatewayHttpsPort: null,
    });
    await store.refresh();
    expect(store.error).toBeNull();
  });

  it('ein Fehler einer Nutzeraktion bleibt stehen, bis der Nutzer ihn sieht', async () => {
    const store = new ProjectsStore(makeAuthStore('alice'));
    mockGql.mockRejectedValueOnce(new Error('Löschen verboten'));
    await store.deleteProject('p1');
    const fehler = store.error;
    mockGql.mockResolvedValueOnce({
      projects: [],
      templates: [],
      agentModels: [],
      previewGatewayPort: 4173,
      previewGatewayHttpsPort: null,
    });
    await store.refresh();
    expect(store.error).toBe(fehler);
  });
});
