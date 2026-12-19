import { describe, expect, test } from 'bun:test';
import { PushedVmMemory, VM_MEMORY_STALE_MS } from '../vmMemoryPush';

describe('PushedVmMemory (Speicheranzeige: Empfang der Daemon-Pushes)', () => {
  test('ohne Push gibt es keinen Wert', () => {
    expect(new PushedVmMemory({ staleMs: 100 }).current()).toBeNull();
  });

  test('ein frischer Push ist der aktuelle Wert', () => {
    let now = 1000;
    const pushed = new PushedVmMemory({ staleMs: 100, now: () => now });
    pushed.receive({ totalBytes: 4096, availableBytes: 1024 });
    now = 1100;
    expect(pushed.current()).toEqual({ totalBytes: 4096, availableBytes: 1024 });
  });

  test('bleiben die Pushes aus, verfällt der Wert — lieber keine Anzeige als eine falsche', () => {
    let now = 1000;
    const pushed = new PushedVmMemory({ staleMs: 100, now: () => now });
    pushed.receive({ totalBytes: 4096, availableBytes: 1024 });
    now = 1101;
    expect(pushed.current()).toBeNull();
  });

  test('der Default verzeiht zwei verpasste 10-s-Takte', () => {
    expect(VM_MEMORY_STALE_MS).toBe(30_000);
  });
});
