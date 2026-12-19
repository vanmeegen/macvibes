import { describe, expect, test } from 'bun:test';
import { parseVmMemory, vmMemoryFromMeminfo } from '../vmMemory';

const MEMINFO = [
  'MemTotal:        4028776 kB',
  'MemFree:         2911204 kB',
  'MemAvailable:    3456120 kB',
  'Buffers:           31024 kB',
  '',
].join('\n');

describe('vmMemoryFromMeminfo (Speicheranzeige der Live-Session)', () => {
  test('liest MemTotal und MemAvailable aus /proc/meminfo, in Bytes', () => {
    expect(vmMemoryFromMeminfo(MEMINFO)).toEqual({
      totalBytes: 4028776 * 1024,
      availableBytes: 3456120 * 1024,
    });
  });

  test('ohne MemAvailable (oder MemTotal) gibt es keinen Befund', () => {
    expect(() => vmMemoryFromMeminfo('MemTotal: 1024 kB\n')).toThrow();
    expect(() => vmMemoryFromMeminfo('MemAvailable: 1024 kB\n')).toThrow();
  });
});

describe('parseVmMemory (Wire-Whitelist)', () => {
  test('nimmt plausible Werte an', () => {
    expect(parseVmMemory({ totalBytes: 4096, availableBytes: 1024 })).toEqual({
      totalBytes: 4096,
      availableBytes: 1024,
    });
  });

  test('verwirft Unplausibles statt es durchzureichen', () => {
    expect(parseVmMemory(null)).toBeNull();
    expect(parseVmMemory({ totalBytes: '4096', availableBytes: 1 })).toBeNull();
    expect(parseVmMemory({ totalBytes: 4096 })).toBeNull();
    expect(parseVmMemory({ totalBytes: -1, availableBytes: 0 })).toBeNull();
    expect(parseVmMemory({ totalBytes: 0, availableBytes: 0 })).toBeNull();
    expect(parseVmMemory({ totalBytes: 1024, availableBytes: 2048 })).toBeNull();
    expect(parseVmMemory({ totalBytes: 1.5, availableBytes: 1 })).toBeNull();
    expect(parseVmMemory({ totalBytes: Number.POSITIVE_INFINITY, availableBytes: 1 })).toBeNull();
    // Mehr als 1 TiB hat keine macvibes-VM — ein solcher Wert ist Unsinn.
    expect(parseVmMemory({ totalBytes: 2 ** 41, availableBytes: 1 })).toBeNull();
  });
});
