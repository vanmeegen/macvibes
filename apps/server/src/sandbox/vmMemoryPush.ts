import type { VmMemory } from '../core/vmMemory';

/**
 * Ab wann ein Speicher-Push als veraltet gilt: der Daemon meldet alle 10 s
 * (agent/daemon/vmMemoryReporter), zwei verpasste Takte werden verziehen.
 */
export const VM_MEMORY_STALE_MS = 30_000;

export interface PushedVmMemoryOptions {
  /** Ab wann ein Push als veraltet gilt. */
  staleMs: number;
  /** Zeitquelle (Tests). */
  now?: () => number;
}

/**
 * Host-seitiger Empfänger der vm-memory-Pushes des VM-Daemons. Bleiben sie
 * aus (Daemon neu gestartet, Verbindung weg), verfällt der Wert: lieber
 * keine Anzeige als eine veraltete.
 */
export class PushedVmMemory {
  private last: { memory: VmMemory; at: number } | null = null;

  constructor(private readonly options: PushedVmMemoryOptions) {}

  receive(memory: VmMemory): void {
    this.last = { memory, at: this.now() };
  }

  current(): VmMemory | null {
    if (this.last === null || this.now() - this.last.at > this.options.staleMs) return null;
    return this.last.memory;
  }

  private now(): number {
    return (this.options.now ?? Date.now)();
  }
}
