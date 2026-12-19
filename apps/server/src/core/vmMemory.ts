/**
 * Arbeitsspeicher einer Sandbox-VM — Vokabular für die Speicheranzeige der
 * Live-Session. Der Agent-Daemon liest `/proc/meminfo` IN der VM und pusht
 * den Befund über seine bestehende Verbindung (wie den Preview-Status,
 * ADR 0001); der Host reicht ihn über GraphQL ans UI.
 *
 * ACHTUNG: wird ins VM-Bundle gebündelt (agent/daemon/__tests__/bundleGrenze)
 * — deshalb importfrei.
 */
export interface VmMemory {
  /** Gesamter Arbeitsspeicher der VM (MemTotal). */
  totalBytes: number;
  /** Noch verfügbar, inkl. freigebbarem Cache (MemAvailable). */
  availableBytes: number;
}

/** Obergrenze für Plausibilität: keine macvibes-VM hat mehr als 1 TiB. */
const MAX_VM_MEMORY_BYTES = 2 ** 40;

function meminfoKiB(text: string, key: string): number {
  const match = new RegExp(`^${key}:\\s+(\\d+)\\s+kB$`, 'm').exec(text);
  if (match?.[1] === undefined) {
    throw new Error(`/proc/meminfo ohne ${key}`);
  }
  return Number(match[1]);
}

/** Wirft, wenn `/proc/meminfo` die beiden Werte nicht hergibt. */
export function vmMemoryFromMeminfo(text: string): VmMemory {
  return {
    totalBytes: meminfoKiB(text, 'MemTotal') * 1024,
    availableBytes: meminfoKiB(text, 'MemAvailable') * 1024,
  };
}

function isByteCount(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= MAX_VM_MEMORY_BYTES
  );
}

/** Wire-Whitelist: nur plausible Werte aus der VM durchreichen, sonst null. */
export function parseVmMemory(value: unknown): VmMemory | null {
  if (typeof value !== 'object' || value === null) return null;
  const { totalBytes, availableBytes } = value as Record<string, unknown>;
  if (!isByteCount(totalBytes) || !isByteCount(availableBytes)) return null;
  if (totalBytes === 0 || availableBytes > totalBytes) return null;
  return { totalBytes, availableBytes };
}
