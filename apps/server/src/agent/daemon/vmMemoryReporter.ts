import { vmMemoryFromMeminfo } from '../../core/vmMemory';
import type { VmMemory } from '../../core/vmMemory';

/** Takt der Speicheranzeige: alle 10 s ein frischer Wert aus der VM. */
export const VM_MEMORY_INTERVAL_MS = 10_000;

export interface VmMemoryReporterDeps {
  /** Liest /proc/meminfo IN der VM. */
  readMeminfo: () => Promise<string>;
  /** Pusht den Befund über die Daemon-Verbindung zum Host. */
  send: (memory: VmMemory) => void;
  /** Lese-/Parsefehler melden — gesendet wird dann nichts. */
  onError: (error: unknown) => void;
  /** Takt (Default VM_MEMORY_INTERVAL_MS). */
  intervalMs?: number;
}

/**
 * Misst den Arbeitsspeicher der VM und pusht ihn wie den Preview-Status über
 * die bestehende Daemon-Verbindung (ADR 0001) — der Host sieht in die VM
 * nicht hinein. Bei jedem Takt wird gesendet, auch unverändert: der Host
 * erkennt am Ausbleiben, dass der Wert veraltet ist.
 */
export class VmMemoryReporter {
  private stopped = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly deps: VmMemoryReporterDeps) {}

  start(): void {
    if (this.timer !== null || this.stopped) return;
    void this.report();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private async report(): Promise<void> {
    if (this.stopped) return;
    try {
      const memory = vmMemoryFromMeminfo(await this.deps.readMeminfo());
      if (!this.stopped) this.deps.send(memory);
    } catch (error) {
      this.deps.onError(error);
    }
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.report();
    }, this.deps.intervalMs ?? VM_MEMORY_INTERVAL_MS);
  }
}
