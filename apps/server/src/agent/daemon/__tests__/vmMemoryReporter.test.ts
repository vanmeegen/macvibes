import { describe, expect, test } from 'bun:test';
import type { VmMemory } from '../../../core/vmMemory';
import { waitFor } from '../../../testing/testUtils';
import { VM_MEMORY_INTERVAL_MS, VmMemoryReporter } from '../vmMemoryReporter';

function meminfo(totalKiB: number, availableKiB: number): string {
  return `MemTotal: ${totalKiB} kB\nMemFree: 1 kB\nMemAvailable: ${availableKiB} kB\n`;
}

describe('VmMemoryReporter (Speicheranzeige der Live-Session)', () => {
  test('meldet alle 10 Sekunden', () => {
    expect(VM_MEMORY_INTERVAL_MS).toBe(10_000);
  });

  test('meldet sofort beim Start und danach in jedem Takt', async () => {
    const sent: VmMemory[] = [];
    let available = 3000;
    const reporter = new VmMemoryReporter({
      readMeminfo: () => Promise.resolve(meminfo(4000, available--)),
      send: (memory) => sent.push(memory),
      onError: () => undefined,
      intervalMs: 5,
    });
    reporter.start();
    await waitFor(() => sent.length >= 3);
    reporter.stop();
    expect(sent[0]).toEqual({ totalBytes: 4000 * 1024, availableBytes: 3000 * 1024 });
    expect(sent[1]?.availableBytes).toBe(2999 * 1024);
  });

  test('ein Lesefehler wird gemeldet, nichts gesendet — der nächste Takt versucht es neu', async () => {
    const sent: VmMemory[] = [];
    const errors: unknown[] = [];
    let calls = 0;
    const reporter = new VmMemoryReporter({
      readMeminfo: () => {
        calls += 1;
        return calls === 1 ? Promise.reject(new Error('weg')) : Promise.resolve(meminfo(8, 4));
      },
      send: (memory) => sent.push(memory),
      onError: (error) => errors.push(error),
      intervalMs: 5,
    });
    reporter.start();
    await waitFor(() => sent.length >= 1);
    reporter.stop();
    expect(errors).toHaveLength(1);
    expect(sent[0]).toEqual({ totalBytes: 8 * 1024, availableBytes: 4 * 1024 });
  });

  test('nach stop() wird nichts mehr gesendet', async () => {
    const sent: VmMemory[] = [];
    const reporter = new VmMemoryReporter({
      readMeminfo: () => Promise.resolve(meminfo(8, 4)),
      send: (memory) => sent.push(memory),
      onError: () => undefined,
      intervalMs: 5,
    });
    reporter.start();
    await waitFor(() => sent.length >= 1);
    reporter.stop();
    const count = sent.length;
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(sent.length).toBe(count);
  });
});
