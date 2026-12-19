import type { VmMemory } from '../api/types';

export type MemoryLevel = 'ok' | 'warn' | 'critical';

/** Darstellung der Speicheranzeige in der Chat-Kopfzeile. */
export interface MemoryView {
  /** Kurztext im Chip, z. B. „RAM 1,5 / 4,0 GiB". */
  label: string;
  /** Ausführlich: belegt, frei, gesamt und Takt. */
  tooltip: string;
  /** Belegter Anteil in Prozent (gerundet). */
  percent: number;
  /** Ampel: ok < 70 %, warn < 90 %, sonst critical. */
  level: MemoryLevel;
  /** MUI-Chip-Farbe zur Ampel. */
  color: 'default' | 'warning' | 'error';
}

const LEVEL_COLOR: Record<MemoryLevel, MemoryView['color']> = {
  ok: 'default',
  warn: 'warning',
  critical: 'error',
};

const MIB = 1024 ** 2;
const GIB = 1024 ** 3;

const GIB_FORMAT = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const MIB_FORMAT = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

/**
 * Reine Ableitung der Speicheranzeige aus dem VM-Befund des Backends. Die
 * Einheit richtet sich nach dem Gesamtspeicher, damit belegt/frei/gesamt
 * vergleichbar bleiben. „Frei" ist MemAvailable — Cache, den der Kernel bei
 * Bedarf hergibt, zählt also als frei.
 */
export function deriveMemoryView(memory: VmMemory | null): MemoryView | null {
  if (memory === null || memory.totalBytes <= 0) return null;
  const inGib = memory.totalBytes >= GIB;
  const unit = inGib ? 'GiB' : 'MiB';
  const format = (bytes: number): string =>
    inGib ? GIB_FORMAT.format(bytes / GIB) : MIB_FORMAT.format(bytes / MIB);
  const used = format(memory.usedBytes);
  const total = format(memory.totalBytes);
  const percent = Math.round((memory.usedBytes / memory.totalBytes) * 100);
  const level: MemoryLevel = percent >= 90 ? 'critical' : percent >= 70 ? 'warn' : 'ok';
  return {
    label: `RAM ${used} / ${total} ${unit}`,
    tooltip:
      `Arbeitsspeicher der VM: ${used} ${unit} belegt, ${format(memory.availableBytes)} ${unit} ` +
      `frei (inkl. Cache) von ${total} ${unit} — aktualisiert alle 10 s`,
    percent,
    level,
    color: LEVEL_COLOR[level],
  };
}
