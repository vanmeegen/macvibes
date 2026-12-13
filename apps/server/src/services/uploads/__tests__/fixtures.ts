import { deflateRawSync } from 'node:zlib';

/**
 * Test-Fixtures für die Upload-Prüfung: kleinste gültige Dateien je Typ, im
 * Test zusammengesetzt statt als Binärdatei eingecheckt — so steht im Test,
 * WAS an der Datei falsch ist.
 */

const enc = new TextEncoder();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntryInput {
  name: string;
  content?: string | Uint8Array;
  /** Angebliche unkomprimierte Größe im Verzeichnis (für Bomben-Tests). */
  declaredSize?: number;
  /** Allgemeines Bit-Flag (Bit 0 = verschlüsselt). */
  flags?: number;
}

/** Baut ein ZIP (Deflate) mit zentralem Verzeichnis. */
export function buildZip(entries: ZipEntryInput[]): Uint8Array {
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const entry of entries) {
    const raw =
      typeof entry.content === 'string'
        ? enc.encode(entry.content)
        : (entry.content ?? new Uint8Array());
    const data = new Uint8Array(deflateRawSync(raw));
    const name = enc.encode(entry.name);
    const size = entry.declaredSize ?? raw.length;
    const flags = entry.flags ?? 0;

    const local = new Uint8Array(30 + name.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, flags, true);
    lv.setUint16(8, 8, true);
    lv.setUint32(14, crc32(raw), true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(data, 30 + name.length);

    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, flags, true);
    cv.setUint16(10, 8, true);
    cv.setUint32(16, crc32(raw), true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    central.set(name, 46);

    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }
  const centralSize = centrals.reduce((sum, c) => sum + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  return concat([...locals, ...centrals, end]);
}

export function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

const CONTENT_TYPES =
  '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>';
const RELS =
  '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>';

export function docx(extra: ZipEntryInput[] = []): Uint8Array {
  return buildZip([
    { name: '[Content_Types].xml', content: CONTENT_TYPES },
    { name: '_rels/.rels', content: RELS },
    { name: 'word/document.xml', content: '<w:document/>' },
    ...extra,
  ]);
}

export function xlsx(extra: ZipEntryInput[] = []): Uint8Array {
  return buildZip([
    { name: '[Content_Types].xml', content: CONTENT_TYPES },
    { name: '_rels/.rels', content: RELS },
    { name: 'xl/workbook.xml', content: '<workbook/>' },
    ...extra,
  ]);
}

export function pptx(extra: ZipEntryInput[] = []): Uint8Array {
  return buildZip([
    { name: '[Content_Types].xml', content: CONTENT_TYPES },
    { name: '_rels/.rels', content: RELS },
    { name: 'ppt/presentation.xml', content: '<p:presentation/>' },
    ...extra,
  ]);
}

/** Relationship-Datei mit EINEM Eintrag. */
export function rels(type: string, target: string, external: boolean): string {
  return (
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" ` +
    `Target="${target}"${external ? ' TargetMode="External"' : ''}/></Relationships>`
  );
}

export function png(width: number, height: number): Uint8Array {
  const out = new Uint8Array(33);
  out.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const view = new DataView(out.buffer);
  view.setUint32(8, 13);
  out.set(enc.encode('IHDR'), 12);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return out;
}

export function gif(width: number, height: number): Uint8Array {
  const out = new Uint8Array(13);
  out.set(enc.encode('GIF89a'));
  const view = new DataView(out.buffer);
  view.setUint16(6, width, true);
  view.setUint16(8, height, true);
  return out;
}

/** JPEG: SOI, ein APP0-Segment, dann SOF0 mit den Maßen. */
export function jpeg(width: number, height: number): Uint8Array {
  const app0 = [0xff, 0xe0, 0x00, 0x04, 0x00, 0x00];
  const sof = [
    0xff,
    0xc0,
    0x00,
    0x0b,
    0x08,
    height >> 8,
    height & 0xff,
    width >> 8,
    width & 0xff,
    0x01,
    0x01,
    0x11,
    0x00,
  ];
  return new Uint8Array([0xff, 0xd8, ...app0, ...sof, 0xff, 0xd9]);
}

/** WebP (VP8X, erweitertes Format) mit den Maßen. */
export function webp(width: number, height: number): Uint8Array {
  const out = new Uint8Array(30);
  out.set(enc.encode('RIFF'));
  new DataView(out.buffer).setUint32(4, 22, true);
  out.set(enc.encode('WEBPVP8X'), 8);
  new DataView(out.buffer).setUint32(16, 10, true);
  const w = width - 1;
  const h = height - 1;
  out.set(
    [w & 0xff, (w >> 8) & 0xff, (w >> 16) & 0xff, h & 0xff, (h >> 8) & 0xff, (h >> 16) & 0xff],
    24,
  );
  return out;
}

export function pdf(body = ''): Uint8Array {
  return enc.encode(
    `%PDF-1.7\n1 0 obj\n<< /Type /Catalog ${body} >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n`,
  );
}

export function svg(inner = '<rect width="10" height="10"/>', prolog = ''): Uint8Array {
  return enc.encode(
    `${prolog}<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${inner}</svg>`,
  );
}

export const text = (value: string): Uint8Array => enc.encode(value);
