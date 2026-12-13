import {
  UPLOAD_EXTENSIONS,
  UPLOAD_MEDIA_TYPES,
  formatBytes,
  uploadExtension,
  type UploadKind,
  type UploadLimits,
} from '@macvibes/shared';
import { readZipDirectory, readZipEntry, type ZipEntry } from './zipDirectory';

/**
 * Prüfung einer hochgeladenen Datei, BEVOR irgendetwas sie anfasst: sie läuft
 * auf dem Host über die Bytes in der Quarantäne; erst eine bestandene Prüfung
 * gibt die Datei für die VM frei.
 *
 * Grundsätze:
 * - Der Typ kommt aus dem INHALT, nicht aus Endung oder Browser-Angabe; die
 *   Endung muss dazu passen.
 * - Ablehnen statt reparieren: eine Datei mit aktivem Inhalt wird nicht
 *   „gesäubert", sondern mit Begründung zurückgewiesen.
 * - Der Host interpretiert so wenig wie möglich (Kopfdaten, ZIP-Verzeichnis,
 *   Mustersuche). Wirklich geöffnet werden die Dateien nur in der MicroVM.
 *
 * Grenzen, ehrlich benannt: Es ist KEIN Virenscanner. Die PDF- und
 * SVG-Prüfung ist eine Mustersuche — in komprimierten PDF-Objektströmen
 * versteckter aktiver Inhalt bleibt unentdeckt.
 */

export interface UploadCheckInput {
  name: string;
  bytes: Uint8Array;
  limits: UploadLimits;
}

export type UploadCheckResult =
  | { ok: true; kind: UploadKind; mediaType: string; width?: number; height?: number }
  | { ok: false; reason: string };

const reject = (reason: string): UploadCheckResult => ({ ok: false, reason });

/** Bild-Obergrenze gegen Pixelbomben (kleine Datei, riesige Fläche). */
const MAX_IMAGE_PIXELS = 100_000_000;
const MAX_SVG_BYTES = 2 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 5000;
const MAX_ZIP_UNCOMPRESSED_BYTES = 500 * 1024 * 1024;
/** Obergrenze je gelesener Relationship-Datei und für alle zusammen. */
const MAX_RELS_BYTES = 1024 * 1024;
const MAX_RELS_TOTAL_BYTES = 16 * 1024 * 1024;

const LEGACY_HINTS: Readonly<Record<string, string>> = {
  doc: '.docx',
  xls: '.xlsx',
  ppt: '.pptx',
};

export function checkUpload(input: UploadCheckInput): UploadCheckResult {
  const { bytes, limits } = input;
  const extension = uploadExtension(input.name);
  const legacy = LEGACY_HINTS[extension];
  if (legacy !== undefined) {
    return reject(
      `Das alte Format .${extension} wird nicht unterstützt — bitte als ${legacy} speichern.`,
    );
  }
  const expected = UPLOAD_EXTENSIONS[extension];
  if (expected === undefined) {
    return reject(
      `Dieser Dateityp wird nicht unterstützt. Erlaubt: ${Object.keys(UPLOAD_EXTENSIONS).join(', ')}.`,
    );
  }
  if (bytes.length === 0) return reject('Die Datei ist leer.');
  if (bytes.length > limits.maxFileBytes) {
    return reject(
      `Die Datei ist zu groß (${formatBytes(bytes.length)}, erlaubt ${formatBytes(limits.maxFileBytes)}).`,
    );
  }

  const sniffed = sniff(bytes);
  if (sniffed === 'zip') return checkOffice(bytes, expected);
  // SVG ist Text ohne feste Signatur: was sich als .svg ausgibt und sonst
  // nichts Erkennbares ist, bekommt die genaue Begründung aus checkSvg.
  if (sniffed === null && expected === 'svg') return checkSvg(bytes);
  if (sniffed !== expected) {
    return reject(`Der Inhalt der Datei passt nicht zur Endung .${extension}.`);
  }
  switch (sniffed) {
    case 'png':
    case 'jpeg':
    case 'gif':
    case 'webp':
      return checkImage(bytes, sniffed);
    case 'pdf':
      return checkPdf(bytes);
    case 'svg':
      return checkSvg(bytes);
    default:
      return reject(`Der Inhalt der Datei passt nicht zur Endung .${extension}.`);
  }
}

// ── Typ aus dem Inhalt ──────────────────────────────────────────────────────

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((byte, i) => bytes[offset + i] === byte);
}

const ascii = (value: string): number[] => [...value].map((c) => c.charCodeAt(0));

function sniff(bytes: Uint8Array): UploadKind | 'zip' | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (startsWith(bytes, ascii('GIF87a')) || startsWith(bytes, ascii('GIF89a'))) return 'gif';
  if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)) return 'webp';
  if (startsWith(bytes, ascii('%PDF-'))) return 'pdf';
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return 'zip';
  if (looksLikeSvg(bytes)) return 'svg';
  return null;
}

/** Grobe Erkennung über den Anfang; die eigentliche Prüfung folgt in checkSvg. */
function looksLikeSvg(bytes: Uint8Array): boolean {
  const head = new TextDecoder('utf-8')
    .decode(bytes.subarray(0, 4096))
    .replace(/^﻿/, '')
    .trimStart();
  return /^(<\?xml|<!--|<!DOCTYPE\s+svg|<svg[\s>])/i.test(head) && /<svg[\s>]/i.test(head);
}

// ── Bilder ──────────────────────────────────────────────────────────────────

interface Size {
  width: number;
  height: number;
}

function checkImage(bytes: Uint8Array, kind: 'png' | 'jpeg' | 'gif' | 'webp'): UploadCheckResult {
  const size = imageSize(bytes, kind);
  if (size === null || size.width <= 0 || size.height <= 0) {
    return reject('Die Maße des Bildes sind nicht lesbar — die Datei ist beschädigt.');
  }
  if (size.width * size.height > MAX_IMAGE_PIXELS) {
    return reject(
      `Das Bild hat zu viele Bildpunkte (${size.width} × ${size.height}, erlaubt ${MAX_IMAGE_PIXELS / 1_000_000} Megapixel).`,
    );
  }
  return {
    ok: true,
    kind,
    mediaType: UPLOAD_MEDIA_TYPES[kind],
    width: size.width,
    height: size.height,
  };
}

/** Liest NUR die Kopfdaten — dekodiert wird auf dem Host nichts. */
function imageSize(bytes: Uint8Array, kind: 'png' | 'jpeg' | 'gif' | 'webp'): Size | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (kind === 'png') {
    if (bytes.length < 24 || !startsWith(bytes, ascii('IHDR'), 12)) return null;
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (kind === 'gif') {
    if (bytes.length < 10) return null;
    return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
  }
  if (kind === 'webp') return webpSize(bytes, view);
  return jpegSize(bytes, view);
}

function webpSize(bytes: Uint8Array, view: DataView): Size | null {
  if (bytes.length < 30) return null;
  if (startsWith(bytes, ascii('VP8X'), 12)) {
    const u24 = (at: number): number => view.getUint16(at, true) | (view.getUint8(at + 2) << 16);
    return { width: u24(24) + 1, height: u24(27) + 1 };
  }
  if (startsWith(bytes, ascii('VP8 '), 12)) {
    return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
  }
  if (startsWith(bytes, ascii('VP8L'), 12)) {
    const bits = view.getUint32(21, true);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

function jpegSize(bytes: Uint8Array, view: DataView): Size | null {
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1] ?? 0;
    // Füllbytes und Marker ohne Länge überspringen.
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      at += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    const length = view.getUint16(at + 2);
    if (length < 2) return null;
    // SOF0–SOF15 tragen die Maße — ausser DHT (C4), JPG (C8) und DAC (CC).
    const isFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) {
      if (at + 9 > bytes.length) return null;
      return { height: view.getUint16(at + 5), width: view.getUint16(at + 7) };
    }
    at += 2 + length;
  }
  return null;
}

// ── Office (OOXML = ZIP) ────────────────────────────────────────────────────

const OFFICE_MAIN_PARTS: ReadonlyArray<{ part: string; kind: UploadKind }> = [
  { part: 'word/document.xml', kind: 'docx' },
  { part: 'xl/workbook.xml', kind: 'xlsx' },
  { part: 'ppt/presentation.xml', kind: 'pptx' },
];

/**
 * Relationship-Typen, die mit externem Ziel Inhalt NACHLADEN oder ausführen
 * (Remote-Template-Injection & Co.). Hyperlinks und extern verknüpfte Bilder
 * sind ebenfalls „externe Beziehungen", aber Alltag — sie bleiben erlaubt.
 */
const DANGEROUS_EXTERNAL_RELATIONS = ['attachedTemplate', 'oleObject', 'frame', 'subDocument'];

function checkOffice(bytes: Uint8Array, expected: UploadKind): UploadCheckResult {
  const mismatch = `Der Inhalt der Datei passt nicht zur Endung .${expected}.`;
  if (expected !== 'docx' && expected !== 'xlsx' && expected !== 'pptx') return reject(mismatch);

  const directory = readZipDirectory(bytes, MAX_ZIP_ENTRIES);
  if (!directory.ok) return reject(directory.reason);
  const { entries } = directory;

  let total = 0;
  for (const entry of entries) {
    if (!isSafeEntryName(entry.name)) {
      return reject('Die Datei enthält einen unzulässigen Pfad und wird abgelehnt.');
    }
    if ((entry.flags & 1) !== 0) {
      return reject('Die Datei ist verschlüsselt (Kennwortschutz) und kann nicht geprüft werden.');
    }
    total += entry.uncompressedSize;
  }
  if (total > MAX_ZIP_UNCOMPRESSED_BYTES) {
    return reject(
      `Die Datei wäre entpackt zu groß (${formatBytes(total)}, erlaubt ${formatBytes(MAX_ZIP_UNCOMPRESSED_BYTES)}).`,
    );
  }

  const names = new Set(entries.map((entry) => entry.name));
  const actual = OFFICE_MAIN_PARTS.find(({ part }) => names.has(part))?.kind;
  if (!names.has('[Content_Types].xml') || actual !== expected) return reject(mismatch);

  for (const entry of entries) {
    const lower = entry.name.toLowerCase();
    const base = lower.slice(lower.lastIndexOf('/') + 1);
    if (base === 'vbaproject.bin' || base === 'vbadata.xml') {
      return reject('Die Datei enthält Makros und wird abgelehnt. Bitte ohne Makros speichern.');
    }
    if (lower.includes('/activex/')) {
      return reject('Die Datei enthält ActiveX-Steuerelemente und wird abgelehnt.');
    }
    if (lower.includes('/embeddings/') && base.endsWith('.bin')) {
      return reject('Die Datei enthält ein eingebettetes OLE-Objekt und wird abgelehnt.');
    }
  }
  return (
    checkOfficeRelations(bytes, entries) ?? {
      ok: true,
      kind: expected,
      mediaType: UPLOAD_MEDIA_TYPES[expected],
    }
  );
}

function isSafeEntryName(name: string): boolean {
  if (name.length === 0 || name.includes('\0') || name.includes('\\')) return false;
  if (name.startsWith('/') || /^[A-Za-z]:/.test(name)) return false;
  return !name.split('/').includes('..');
}

function checkOfficeRelations(bytes: Uint8Array, entries: ZipEntry[]): UploadCheckResult | null {
  const decoder = new TextDecoder('utf-8');
  let read = 0;
  for (const entry of entries) {
    if (!entry.name.toLowerCase().endsWith('.rels')) continue;
    const content = readZipEntry(bytes, entry, MAX_RELS_BYTES);
    if (content === null) return reject('Die Datei ist beschädigt (Beziehungen nicht lesbar).');
    read += content.length;
    if (read > MAX_RELS_TOTAL_BYTES)
      return reject('Die Datei ist beschädigt (Beziehungen nicht lesbar).');
    for (const tag of decoder.decode(content).match(/<Relationship\b[^>]*>/gi) ?? []) {
      if (!/TargetMode\s*=\s*["']External["']/i.test(tag)) continue;
      const type = /\bType\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1] ?? '';
      const relation = type.slice(type.lastIndexOf('/') + 1);
      if (DANGEROUS_EXTERNAL_RELATIONS.includes(relation)) {
        return reject(
          'Die Datei lädt Inhalte von extern nach (Vorlage oder verknüpftes Objekt) und wird abgelehnt.',
        );
      }
    }
  }
  return null;
}

// ── PDF ─────────────────────────────────────────────────────────────────────

const PDF_FINDINGS: ReadonlyArray<{ names: string[]; reason: string }> = [
  {
    names: ['Encrypt'],
    reason: 'Das PDF ist verschlüsselt (Kennwortschutz) und kann nicht geprüft werden.',
  },
  { names: ['JavaScript', 'JS'], reason: 'Das PDF enthält JavaScript und wird abgelehnt.' },
  {
    names: ['Launch'],
    reason: 'Das PDF kann Programme starten (Launch-Aktion) und wird abgelehnt.',
  },
  {
    names: ['EmbeddedFile', 'EmbeddedFiles'],
    reason: 'Das PDF enthält eingebettete Dateien und wird abgelehnt.',
  },
];

function checkPdf(bytes: Uint8Array): UploadCheckResult {
  // latin1: jedes Byte wird genau ein Zeichen — Offsets und Muster bleiben stabil.
  const content = new TextDecoder('latin1').decode(bytes);
  const found = new Set<string>();
  // PDF-Namen: „/" + Zeichen bis zum nächsten Trenner; „#xx" maskiert ein Zeichen.
  for (const match of content.matchAll(/\/([A-Za-z#][A-Za-z0-9#]{1,24})/g)) {
    const raw = match[1] ?? '';
    found.add(
      raw.includes('#')
        ? raw.replace(/#([0-9A-Fa-f]{2})/g, (_, hex: string) =>
            String.fromCharCode(parseInt(hex, 16)),
          )
        : raw,
    );
  }
  for (const finding of PDF_FINDINGS) {
    if (finding.names.some((name) => found.has(name))) return reject(finding.reason);
  }
  return { ok: true, kind: 'pdf', mediaType: UPLOAD_MEDIA_TYPES.pdf };
}

// ── SVG ─────────────────────────────────────────────────────────────────────

function checkSvg(bytes: Uint8Array): UploadCheckResult {
  if (bytes.length > MAX_SVG_BYTES) {
    return reject(
      `Die SVG-Datei ist zu groß (${formatBytes(bytes.length)}, erlaubt ${formatBytes(MAX_SVG_BYTES)}).`,
    );
  }
  let source: string;
  try {
    source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return reject('Die SVG-Datei ist kein gültiges UTF-8 und wird abgelehnt.');
  }
  if (source.includes('\0'))
    return reject('Die SVG-Datei ist kein gültiges UTF-8 und wird abgelehnt.');
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) {
    return reject('Die SVG-Datei enthält eine DOCTYPE-/Entity-Deklaration und wird abgelehnt.');
  }
  // Zeichenreferenzen auflösen, sonst versteckt sich „javascript:" dahinter.
  const text = source
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);?/g, (_, dec: string) => safeCodePoint(parseInt(dec, 10)))
    .replace(/[\t\n\r]/g, ' ');

  if (!/<svg[\s>]/i.test(text)) return reject('Der Inhalt der Datei passt nicht zur Endung .svg.');
  if (/<script[\s>/]|[\s"'/]on[a-z]+\s*=|javascript\s*:|vbscript\s*:/i.test(text)) {
    return reject('Die SVG-Datei enthält Skript-Code und wird abgelehnt.');
  }
  if (/<(foreignObject|iframe|embed|object)[\s>/]/i.test(text)) {
    return reject(
      'Die SVG-Datei enthält eingebettete Fremdinhalte (foreignObject) und wird abgelehnt.',
    );
  }
  for (const match of text.matchAll(/\b(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const target = (match[1] ?? match[2] ?? '').trim();
    if (target.startsWith('#') || /^data:image\/(png|jpeg|gif|webp);/i.test(target)) continue;
    return reject('Die SVG-Datei verweist auf externe Inhalte und wird abgelehnt.');
  }
  if (/@import|url\(\s*["']?\s*(?!#|data:image\/)[^)\s]/i.test(text)) {
    return reject('Die SVG-Datei verweist auf externe Inhalte und wird abgelehnt.');
  }
  return { ok: true, kind: 'svg', mediaType: UPLOAD_MEDIA_TYPES.svg };
}

function safeCodePoint(code: number): string {
  return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
}

// ── Dateiname ───────────────────────────────────────────────────────────────

const MAX_NAME_LENGTH = 120;

/**
 * Macht aus dem vom Browser gemeldeten Namen einen, der als Dateiname in der
 * VM und in Meldungen gefahrlos ist: nur der letzte Pfadteil, keine Steuer-
 * oder Shell-Sonderzeichen, keine führenden Punkte, begrenzte Länge.
 */
export function sanitizeUploadName(name: string): string {
  const base = name.normalize('NFC').split(/[/\\]/).pop() ?? '';
  const cleaned = base
    .replace(/[^\p{L}\p{N}._ ()-]+/gu, '_')
    .replace(/^[. ]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const dot = cleaned.lastIndexOf('.');
  const extension = dot > 0 ? cleaned.slice(dot + 1).toLowerCase() : '';
  let stem = (dot > 0 ? cleaned.slice(0, dot) : cleaned).replace(/[. ]+$/, '');
  if (stem.replace(/_/g, '').length === 0) stem = 'datei';
  const suffix = extension.length > 0 ? `.${extension}` : '';
  return stem.slice(0, MAX_NAME_LENGTH - suffix.length) + suffix;
}
