import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { NotesStore } from './NotesStore';

function answer(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('NotesStore', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('erlaubt das Anlegen erst mit Text', () => {
    const store = new NotesStore();
    expect(store.canAdd).toBe(false);
    store.setDraft('  Einkaufen  ');
    expect(store.canAdd).toBe(true);
  });

  it('stellt eine neue Notiz vorne an und leert die Eingabe', async () => {
    const note = { id: 1, text: 'Einkaufen', createdAt: '2026-12-19T10:00:00.000Z' };
    const fetchMock = vi.fn<() => Promise<Response>>(async () =>
      answer({ data: { addNote: note } }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const store = new NotesStore();
    store.setDraft('  Einkaufen  ');
    await store.add();

    expect(store.notes).toEqual([note]);
    expect(store.draft).toBe('');
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('meldet GraphQL-Fehler sichtbar statt sie zu verschlucken', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<() => Promise<Response>>(async () => answer({ errors: [{ message: 'kaputt' }] })),
    );
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const store = new NotesStore();
    await store.load();

    expect(store.error).toBe('kaputt');
    expect(store.loading).toBe(false);
  });
});
