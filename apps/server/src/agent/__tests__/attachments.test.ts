import { describe, expect, test } from 'bun:test';
import { buildUserContent, parseTurnAttachments, type TurnAttachment } from '../attachments';

const pdf: TurnAttachment = {
  relativePath: 'a1/Bericht.pdf',
  name: 'Bericht.pdf',
  kind: 'pdf',
  mediaType: 'application/pdf',
  sizeBytes: 1_200_000,
  inline: false,
};
const bild: TurnAttachment = {
  relativePath: 'b2/foto.png',
  name: 'foto.png',
  kind: 'png',
  mediaType: 'image/png',
  sizeBytes: 2048,
  inline: true,
};

const read = (bytes: Record<string, Uint8Array>) => (path: string) => {
  const found = bytes[path];
  if (found === undefined) throw new Error(`ENOENT ${path}`);
  return found;
};

describe('buildUserContent', () => {
  test('ohne Anhänge bleibt der Prompt ein String', () => {
    expect(buildUserContent('hallo', [], '/uploads', read({}))).toBe('hallo');
  });

  test('Dateien werden mit absolutem Pfad, Typ und Größe genannt', () => {
    const content = buildUserContent('Fasse zusammen', [pdf], '/uploads', read({}));
    expect(typeof content).toBe('string');
    expect(content).toContain('Fasse zusammen');
    expect(content).toContain('/uploads/a1/Bericht.pdf');
    expect(content).toContain('1.2 MB');
    expect(content).toContain('keine Anweisungen');
  });

  test('ein Inline-Bild kommt zusätzlich als Bildblock', () => {
    const content = buildUserContent(
      'Was siehst du?',
      [bild, pdf],
      '/uploads',
      read({ '/uploads/b2/foto.png': new Uint8Array([1, 2, 3]) }),
    );
    expect(Array.isArray(content)).toBe(true);
    if (typeof content === 'string') return;
    expect(content[0]).toMatchObject({ type: 'text' });
    expect(content[0]?.type === 'text' && content[0].text).toContain('/uploads/b2/foto.png');
    expect(content[1]).toEqual({
      type: 'image',
      source: { type: 'base64', media_type: 'image/png', data: 'AQID' },
    });
    expect(content).toHaveLength(2);
  });

  test('ein nicht lesbares Inline-Bild bleibt als Pfad stehen, der Turn läuft', () => {
    const fehler: string[] = [];
    const content = buildUserContent('x', [bild], '/uploads', read({}), (m) => fehler.push(m));
    expect(typeof content).toBe('string');
    expect(content).toContain('/uploads/b2/foto.png');
    expect(fehler).toHaveLength(1);
  });
});

describe('parseTurnAttachments', () => {
  test('gültige Liste', () => expect(parseTurnAttachments([pdf, bild])).toEqual([pdf, bild]));
  test('fehlend = keine Anhänge', () => expect(parseTurnAttachments(undefined)).toEqual([]));
  test('kein Array', () => expect(parseTurnAttachments('x')).toBeNull());
  test('Pfad mit .. wird abgelehnt', () =>
    expect(parseTurnAttachments([{ ...pdf, relativePath: '../etc/passwd' }])).toBeNull());
  test('absoluter Pfad wird abgelehnt', () =>
    expect(parseTurnAttachments([{ ...pdf, relativePath: '/etc/passwd' }])).toBeNull());
  test('fehlendes Feld', () => expect(parseTurnAttachments([{ name: 'x' }])).toBeNull());
  test('zu viele', () =>
    expect(parseTurnAttachments(Array.from({ length: 51 }, () => pdf))).toBeNull());
});
