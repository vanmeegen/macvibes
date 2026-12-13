import { beforeEach, describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_UPLOAD_LIMITS } from '@macvibes/shared';
import { uploadsDirFor } from '../../../core/workspaceService';
import type { Db } from '../../../db/client';
import { projects, type UserRow } from '../../../db/schema';
import { createTempDir, createTestDb, createUser, trackTempDirs } from '../../../testing/testUtils';
import { UploadStore } from '../uploadStore';
import { docx, pdf, png, svg } from './fixtures';

const dirs = trackTempDirs();
let db: Db;
let home: string;
let owner: UserRow;
let other: UserRow;
let store: UploadStore;
let now: number;

async function createProject(id: string, ownerId: string): Promise<void> {
  await db.insert(projects).values({
    id,
    name: `Projekt ${id}`,
    branchName: `x/${id}`,
    templateDir: 'pwa',
    devCommand: 'bun run dev',
    previewPort: 5173,
    ownerId,
  });
}

beforeEach(async () => {
  db = createTestDb();
  home = await createTempDir('macvibes-uploads-');
  dirs.push(home);
  owner = await createUser(db, 'marco');
  other = await createUser(db, 'gast');
  await createProject('p1', owner.id);
  now = 1_800_000_000_000;
  store = new UploadStore({
    db,
    macvibesHome: home,
    limits: DEFAULT_UPLOAD_LIMITS,
    now: () => now,
  });
});

const accept = (name: string, bytes: Uint8Array, user: UserRow = owner) =>
  store.accept(user, { projectId: 'p1', name, bytes });

describe('UploadStore.accept', () => {
  test('geprüfte Datei liegt nur lesbar im Upload-Verzeichnis und in der DB', async () => {
    const row = await accept('Bericht 2026.pdf', pdf());
    expect(row).toMatchObject({
      projectId: 'p1',
      uploaderId: owner.id,
      name: 'Bericht 2026.pdf',
      kind: 'pdf',
      turnId: null,
    });
    const path = join(uploadsDirFor(home, 'p1'), row.id, 'Bericht 2026.pdf');
    expect(readFileSync(path)).toEqual(Buffer.from(pdf()));
    expect(statSync(path).mode & 0o222).toBe(0);
    expect(row.sha256).toHaveLength(64);
  });

  test('Bildmaße werden gespeichert', async () => {
    expect(await accept('a.png', png(640, 480))).toMatchObject({ width: 640, height: 480 });
  });

  test('abgelehnte Datei hinterlässt nichts — weder Datei noch Zeile noch Quarantäne-Rest', async () => {
    await expect(
      accept('makro.docx', docx([{ name: 'word/vbaProject.bin', content: 'x' }])),
    ).rejects.toThrow('Makros');
    expect(existsSync(uploadsDirFor(home, 'p1'))).toBe(false);
    expect(await store.pending(owner, 'p1')).toEqual([]);
    const quarantine = join(home, 'upload-quarantine');
    expect(existsSync(quarantine) ? readdirSync(quarantine) : []).toEqual([]);
  });

  test('nur der Eigentümer darf hochladen', async () => {
    await expect(accept('a.png', png(1, 1), other)).rejects.toThrow('Eigentümer');
  });

  test('Projekt-Kontingent', async () => {
    store = new UploadStore({
      db,
      macvibesHome: home,
      limits: { ...DEFAULT_UPLOAD_LIMITS, maxProjectBytes: pdf().length + 10 },
    });
    await accept('a.pdf', pdf());
    await expect(accept('b.pdf', pdf())).rejects.toThrow('Speicherplatz');
  });

  test('nicht mehr wartende Anhänge als eine Nachricht tragen darf', async () => {
    store = new UploadStore({
      db,
      macvibesHome: home,
      limits: { ...DEFAULT_UPLOAD_LIMITS, maxFilesPerMessage: 2 },
    });
    await accept('a.png', png(1, 1));
    await accept('b.png', png(1, 1));
    await expect(accept('c.png', png(1, 1))).rejects.toThrow('höchstens 2');
  });

  test('liegengebliebene, nie gesendete Uploads werden nach einem Tag abgeräumt', async () => {
    const alt = await accept('alt.png', png(1, 1));
    now += 25 * 60 * 60 * 1000;
    const neu = await accept('neu.png', png(1, 1));
    expect((await store.pending(owner, 'p1')).map((r) => r.id)).toEqual([neu.id]);
    expect(existsSync(join(uploadsDirFor(home, 'p1'), alt.id))).toBe(false);
  });
});

describe('UploadStore.remove', () => {
  test('entfernt einen wartenden Anhang samt Datei', async () => {
    const row = await accept('a.png', png(1, 1));
    await store.remove(owner, row.id);
    expect(await store.pending(owner, 'p1')).toEqual([]);
    expect(existsSync(join(uploadsDirFor(home, 'p1'), row.id))).toBe(false);
  });

  test('ein gesendeter Anhang bleibt', async () => {
    const row = await accept('a.png', png(1, 1));
    await store.claim(owner, 'p1', [row.id], 't1');
    await expect(store.remove(owner, row.id)).rejects.toThrow('bereits gesendet');
  });

  test('fremde Anhänge sind nicht entfernbar', async () => {
    const row = await accept('a.png', png(1, 1));
    await expect(store.remove(other, row.id)).rejects.toThrow('nicht gefunden');
  });
});

describe('UploadStore.claim', () => {
  test('bindet die Anhänge an den Turn, in der gewünschten Reihenfolge', async () => {
    const a = await accept('a.png', png(1, 1));
    const b = await accept('b.pdf', pdf());
    await store.claim(owner, 'p1', [b.id, a.id], 't1');
    expect((await store.forTurn('t1')).map((r) => r.name)).toEqual(['b.pdf', 'a.png']);
    expect(await store.pending(owner, 'p1')).toEqual([]);
  });

  test('leere Liste ist erlaubt und tut nichts', async () => {
    await store.claim(owner, 'p1', [], 't1');
    expect(await store.forTurn('t1')).toEqual([]);
  });

  test('unbekannte, fremde oder schon gesendete IDs lassen ALLES ungebunden', async () => {
    const a = await accept('a.png', png(1, 1));
    await expect(store.claim(owner, 'p1', [a.id, 'gibt-es-nicht'], 't1')).rejects.toThrow(
      'nicht mehr verfügbar',
    );
    expect(await store.forTurn('t1')).toEqual([]);
    await store.claim(owner, 'p1', [a.id], 't1');
    await expect(store.claim(owner, 'p1', [a.id], 't2')).rejects.toThrow('nicht mehr verfügbar');
  });

  test('Anhänge eines anderen Projekts werden nicht gebunden', async () => {
    await createProject('p2', owner.id);
    const a = await accept('a.png', png(1, 1));
    await expect(store.claim(owner, 'p2', [a.id], 't1')).rejects.toThrow('nicht mehr verfügbar');
  });

  test('zu viele Anhänge', async () => {
    const ids = Array.from({ length: 11 }, (_, i) => `id-${i}`);
    await expect(store.claim(owner, 'p1', ids, 't1')).rejects.toThrow('höchstens 10');
  });

  test('doppelte IDs', async () => {
    const a = await accept('a.png', png(1, 1));
    await expect(store.claim(owner, 'p1', [a.id, a.id], 't1')).rejects.toThrow(
      'nicht mehr verfügbar',
    );
  });

  test('unclaim gibt die Anhänge wieder frei (Nachricht kam nicht zustande)', async () => {
    const a = await accept('a.png', png(1, 1));
    await store.claim(owner, 'p1', [a.id], 't1');
    await store.unclaim('t1');
    expect((await store.pending(owner, 'p1')).map((r) => r.id)).toEqual([a.id]);
  });
});

describe('UploadStore.turnAttachments', () => {
  test('relativer Pfad <id>/<Name>; kleine Rasterbilder inline, alles andere nur als Pfad', async () => {
    const bild = await accept('a.png', png(100, 100));
    const dok = await accept('b.pdf', pdf());
    const vektor = await accept('c.svg', svg());
    await store.claim(owner, 'p1', [bild.id, dok.id, vektor.id], 't1');
    expect(await store.turnAttachments('t1')).toEqual([
      {
        relativePath: `${bild.id}/a.png`,
        name: 'a.png',
        kind: 'png',
        mediaType: 'image/png',
        sizeBytes: bild.sizeBytes,
        inline: true,
      },
      {
        relativePath: `${dok.id}/b.pdf`,
        name: 'b.pdf',
        kind: 'pdf',
        mediaType: 'application/pdf',
        sizeBytes: dok.sizeBytes,
        inline: false,
      },
      {
        relativePath: `${vektor.id}/c.svg`,
        name: 'c.svg',
        kind: 'svg',
        mediaType: 'image/svg+xml',
        sizeBytes: vektor.sizeBytes,
        inline: false,
      },
    ]);
  });

  test('zu grosse Bildfläche geht nicht inline', async () => {
    const riesig = await accept('a.png', png(9000, 100));
    await store.claim(owner, 'p1', [riesig.id], 't1');
    expect((await store.turnAttachments('t1'))[0]?.inline).toBe(false);
  });
});
