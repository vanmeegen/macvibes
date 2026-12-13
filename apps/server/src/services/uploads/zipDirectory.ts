import { inflateRawSync } from 'node:zlib';

/**
 * Kleinster ZIP-Leser für die Upload-Prüfung: liest NUR das zentrale
 * Verzeichnis und entpackt einzelne Einträge mit harter Obergrenze.
 *
 * Bewusst keine ZIP-Bibliothek: die Prüfung läuft auf dem HOST und soll so
 * wenig fremden Inhalt wie möglich interpretieren. Alles, was hier nicht
 * vorkommt (ZIP64, mehrteilige Archive, Verschlüsselung), wird abgelehnt
 * statt unterstützt — eine Office-Datei in Upload-Größe braucht nichts davon.
 */

export interface ZipEntry {
  name: string;
  /** Allgemeines Bit-Flag; Bit 0 = verschlüsselt. */
  flags: number;
  method: number;
  compressedSize: number;
  /** Größe laut Verzeichnis — eine Behauptung der Datei, kein Messwert. */
  uncompressedSize: number;
  localHeaderOffset: number;
}

export type ZipDirectoryResult = { ok: true; entries: ZipEntry[] } | { ok: false; reason: string };

const END_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const END_MIN_SIZE = 22;
/** Ende-Eintrag + längster erlaubter Kommentar. */
const END_SEARCH_WINDOW = END_MIN_SIZE + 0xffff;

const BROKEN = 'Die Datei ist beschädigt (kein lesbares ZIP-Verzeichnis).';

export function readZipDirectory(bytes: Uint8Array, maxEntries: number): ZipDirectoryResult {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const endOffset = findEnd(view);
  if (endOffset === -1) return { ok: false, reason: BROKEN };

  const disk = view.getUint16(endOffset + 4, true);
  const centralDisk = view.getUint16(endOffset + 6, true);
  const entriesOnDisk = view.getUint16(endOffset + 8, true);
  const total = view.getUint16(endOffset + 10, true);
  const centralSize = view.getUint32(endOffset + 12, true);
  const centralOffset = view.getUint32(endOffset + 16, true);
  if (disk !== 0 || centralDisk !== 0 || entriesOnDisk !== total) {
    return { ok: false, reason: 'Mehrteilige ZIP-Archive werden nicht unterstützt.' };
  }
  if (total === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
    return { ok: false, reason: 'ZIP64-Archive werden nicht unterstützt.' };
  }
  if (total > maxEntries) {
    return {
      ok: false,
      reason: `Die Datei enthält zu viele Einträge (${total}, erlaubt ${maxEntries}).`,
    };
  }
  if (centralOffset + centralSize > endOffset) return { ok: false, reason: BROKEN };

  const decoder = new TextDecoder('utf-8');
  const entries: ZipEntry[] = [];
  let at = centralOffset;
  for (let i = 0; i < total; i++) {
    if (at + 46 > endOffset || view.getUint32(at, true) !== CENTRAL_SIGNATURE) {
      return { ok: false, reason: BROKEN };
    }
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const next = at + 46 + nameLength + extraLength + commentLength;
    if (next > endOffset) return { ok: false, reason: BROKEN };
    entries.push({
      name: decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength)),
      flags: view.getUint16(at + 8, true),
      method: view.getUint16(at + 10, true),
      compressedSize: view.getUint32(at + 20, true),
      uncompressedSize: view.getUint32(at + 24, true),
      localHeaderOffset: view.getUint32(at + 42, true),
    });
    at = next;
  }
  return { ok: true, entries };
}

function findEnd(view: DataView): number {
  const lowest = Math.max(0, view.byteLength - END_SEARCH_WINDOW);
  for (let at = view.byteLength - END_MIN_SIZE; at >= lowest; at--) {
    if (view.getUint32(at, true) === END_SIGNATURE) return at;
  }
  return -1;
}

/**
 * Entpackt EINEN Eintrag, höchstens `maxBytes` — `null`, wenn der Eintrag
 * größer, kaputt oder in einem nicht unterstützten Verfahren gepackt ist.
 * Die Grenze gilt für die ECHTE entpackte Größe (zlib bricht ab), nicht für
 * die Angabe im Verzeichnis.
 */
export function readZipEntry(
  bytes: Uint8Array,
  entry: ZipEntry,
  maxBytes: number,
): Uint8Array | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const at = entry.localHeaderOffset;
  if (at + 30 > bytes.length || view.getUint32(at, true) !== LOCAL_SIGNATURE) return null;
  const start = at + 30 + view.getUint16(at + 26, true) + view.getUint16(at + 28, true);
  const end = start + entry.compressedSize;
  if (end > bytes.length) return null;
  const data = bytes.subarray(start, end);
  if (entry.method === 0) return data.length <= maxBytes ? data : null;
  if (entry.method !== 8) return null;
  try {
    return new Uint8Array(inflateRawSync(data, { maxOutputLength: maxBytes }));
  } catch {
    // Zu groß (ERR_BUFFER_TOO_LARGE) oder kaputter Deflate-Strom — für die
    // Prüfung dasselbe: der Eintrag ist nicht lesbar, der Aufrufer lehnt ab.
    return null;
  }
}
