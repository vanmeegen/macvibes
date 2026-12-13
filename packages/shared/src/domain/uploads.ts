/**
 * Datei-Uploads im Chat: Typen und Grenzen — EINE Quelle für Server (prüft
 * autoritativ) und Web (Dateiauswahl, frühe Rückmeldung).
 */

/** Was macvibes annimmt. Alte Office-Binärformate (.doc/.xls/.ppt) bewusst nicht. */
export const UPLOAD_KINDS = [
  'jpeg',
  'png',
  'gif',
  'webp',
  'svg',
  'pdf',
  'docx',
  'xlsx',
  'pptx',
] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];

/** Erlaubte Dateiendungen (klein geschrieben, ohne Punkt) und ihr Typ. */
export const UPLOAD_EXTENSIONS: Readonly<Record<string, UploadKind>> = {
  jpg: 'jpeg',
  jpeg: 'jpeg',
  png: 'png',
  gif: 'gif',
  webp: 'webp',
  svg: 'svg',
  pdf: 'pdf',
  docx: 'docx',
  xlsx: 'xlsx',
  pptx: 'pptx',
};

export const UPLOAD_MEDIA_TYPES: Readonly<Record<UploadKind, string>> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

/** Typen, die das Modell als Bild direkt in der Nachricht sehen kann. */
export const INLINE_IMAGE_KINDS: readonly UploadKind[] = ['jpeg', 'png', 'gif', 'webp'];

export interface UploadLimits {
  /** Größte einzelne Datei. */
  maxFileBytes: number;
  /** Anhänge pro Nachricht. */
  maxFilesPerMessage: number;
  /** Summe aller Uploads eines Projekts. */
  maxProjectBytes: number;
}

export const DEFAULT_UPLOAD_LIMITS: UploadLimits = {
  maxFileBytes: 25 * 1024 * 1024,
  maxFilesPerMessage: 10,
  maxProjectBytes: 500 * 1024 * 1024,
};

/** Wert für das `accept`-Attribut der Dateiauswahl. */
export const UPLOAD_ACCEPT = Object.keys(UPLOAD_EXTENSIONS)
  .map((ext) => `.${ext}`)
  .join(',');

/** Endung eines Dateinamens, klein geschrieben, ohne Punkt — '' ohne Endung. */
export function uploadExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot <= 0 || dot === fileName.length - 1) return '';
  return fileName.slice(dot + 1).toLowerCase();
}

/** Lesbare Größe für Meldungen und Chips (dezimal wie im Finder: 1 MB = 1000 kB). */
export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1000).toFixed(bytes < 10_000 ? 1 : 0)} kB`;
  return `${(bytes / 1_000_000).toFixed(bytes < 10_000_000 ? 1 : 0)} MB`;
}
