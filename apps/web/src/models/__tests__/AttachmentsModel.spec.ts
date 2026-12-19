import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { AttachmentsModel } from '../AttachmentsModel';

vi.mock('../../api/graphqlClient', () => ({
  gqlRequest: vi.fn(),
  gqlUpload: vi.fn(),
}));

import { gqlRequest, gqlUpload } from '../../api/graphqlClient';

const requestMock = vi.mocked(gqlRequest);
const uploadMock = vi.mocked(gqlUpload);

const file = (name: string, size = 10): File => new File([new Uint8Array(size)], name);
const uploaded = (id: string, name: string) => ({
  uploadAttachment: {
    id,
    name,
    kind: 'pdf',
    mediaType: 'application/pdf',
    sizeBytes: 10,
    width: null,
    height: null,
  },
});

describe('AttachmentsModel', () => {
  let model: AttachmentsModel;

  beforeEach(() => {
    requestMock.mockReset();
    uploadMock.mockReset();
    requestMock.mockResolvedValue({ pendingAttachments: [] });
    model = new AttachmentsModel();
  });

  it('lädt beim Öffnen die schon hochgeladenen, noch nicht gesendeten Dateien', async () => {
    requestMock.mockResolvedValueOnce({
      pendingAttachments: [uploaded('a1', 'alt.pdf').uploadAttachment],
    });
    await model.open('p1');
    expect(model.items).toMatchObject([
      { name: 'alt.pdf', status: 'ready', attachment: { id: 'a1' } },
    ]);
    expect(model.hasReady).toBe(true);
  });

  it('lädt hoch: erst „lädt", dann bereit', async () => {
    await model.open('p1');
    let finish: (value: unknown) => void = () => {};
    uploadMock.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const pending = model.add([file('Bericht.pdf')]);
    expect(model.items).toMatchObject([{ name: 'Bericht.pdf', status: 'uploading' }]);
    expect(model.uploading).toBe(true);
    finish(uploaded('a1', 'Bericht.pdf'));
    await pending;
    expect(model.items).toMatchObject([{ status: 'ready', attachment: { id: 'a1' } }]);
    expect(model.uploading).toBe(false);
    expect(uploadMock.mock.calls[0]?.[1]).toEqual({ projectId: 'p1' });
  });

  it('zeigt die Ablehnung des Servers am Eintrag', async () => {
    await model.open('p1');
    uploadMock.mockRejectedValueOnce(new Error('Die Datei enthält Makros und wird abgelehnt.'));
    await model.add([file('makro.docx')]);
    expect(model.items).toMatchObject([
      { status: 'error', error: 'Die Datei enthält Makros und wird abgelehnt.' },
    ]);
    expect(model.hasReady).toBe(false);
  });

  it('weist falsche Typen und zu grosse Dateien ab, ohne hochzuladen', async () => {
    await model.open('p1');
    await model.add([file('skript.exe'), file('riesig.pdf', 26 * 1024 * 1024)]);
    expect(uploadMock).not.toHaveBeenCalled();
    expect(model.items.map((i) => i.status)).toEqual(['error', 'error']);
    expect(model.items[0]?.error).toContain('nicht unterstützt');
    expect(model.items[1]?.error).toContain('zu groß');
  });

  it('nimmt nicht mehr Dateien an, als eine Nachricht tragen darf', async () => {
    await model.open('p1');
    uploadMock.mockImplementation((_q, _v, f) => Promise.resolve(uploaded(`id-${f.name}`, f.name)));
    await model.add(Array.from({ length: 12 }, (_, i) => file(`f${i}.pdf`)));
    expect(model.items.filter((i) => i.status === 'ready')).toHaveLength(10);
    expect(model.notice).toContain('höchstens 10');
  });

  it('entfernt einen bereiten Anhang auch auf dem Server', async () => {
    await model.open('p1');
    uploadMock.mockResolvedValueOnce(uploaded('a1', 'a.pdf'));
    await model.add([file('a.pdf')]);
    requestMock.mockResolvedValueOnce({ removeAttachment: true });
    await model.remove(model.items[0]!.key);
    expect(model.items).toEqual([]);
    expect(requestMock.mock.calls.at(-1)?.[1]).toEqual({ id: 'a1' });
  });

  it('ein abgelehnter Eintrag verschwindet ohne Server-Aufruf', async () => {
    await model.open('p1');
    await model.add([file('skript.exe')]);
    const calls = requestMock.mock.calls.length;
    await model.remove(model.items[0]!.key);
    expect(model.items).toEqual([]);
    expect(requestMock.mock.calls.length).toBe(calls);
  });

  it('take übergibt die bereiten Anhänge an die Nachricht; restore bringt sie zurück', async () => {
    await model.open('p1');
    uploadMock.mockResolvedValueOnce(uploaded('a1', 'a.pdf'));
    await model.add([file('a.pdf'), file('skript.exe')]);
    const taken = model.take();
    expect(taken.map((a) => a.id)).toEqual(['a1']);
    expect(model.items.map((i) => i.status)).toEqual(['error']);
    model.restore(taken);
    expect(model.items.map((i) => i.status)).toEqual(['ready', 'error']);
  });

  it('ein Upload, der nach dem Projektwechsel fertig wird, landet nicht im neuen Projekt', async () => {
    await model.open('p1');
    let finish: (value: unknown) => void = () => {};
    uploadMock.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const pending = model.add([file('a.pdf')]);
    await model.open('p2');
    finish(uploaded('a1', 'a.pdf'));
    await pending;
    expect(model.items).toEqual([]);
  });
});
