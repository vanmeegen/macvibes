import { describe, expect, it } from 'vite-plus/test';
import { deriveMemoryView } from '../memoryView';

const MIB = 1024 ** 2;
const GIB = 1024 ** 3;

function memory(totalBytes: number, usedBytes: number) {
  return { totalBytes, usedBytes, availableBytes: totalBytes - usedBytes };
}

describe('deriveMemoryView (Speicheranzeige der Live-Session)', () => {
  it('ohne Befund keine Anzeige', () => {
    expect(deriveMemoryView(null)).toBeNull();
  });

  it('belegt / gesamt in GiB mit deutschem Komma, dazu der Anteil', () => {
    const view = deriveMemoryView(memory(4 * GIB, 1.5 * GIB));
    expect(view?.label).toBe('RAM 1,5 / 4,0 GiB');
    expect(view?.percent).toBe(38);
  });

  it('unter 1 GiB in MiB', () => {
    expect(deriveMemoryView(memory(512 * MIB, 300 * MIB))?.label).toBe('RAM 300 / 512 MiB');
  });

  it('der Tooltip nennt den freien Rest und den Takt', () => {
    expect(deriveMemoryView(memory(4 * GIB, 1 * GIB))?.tooltip).toBe(
      'Arbeitsspeicher der VM: 1,0 GiB belegt, 3,0 GiB frei (inkl. Cache) von 4,0 GiB — aktualisiert alle 10 s',
    );
  });

  it('Ampel: bis 69 % ok, ab 70 % Warnung, ab 90 % kritisch', () => {
    expect(deriveMemoryView(memory(100 * MIB, 69 * MIB))?.level).toBe('ok');
    expect(deriveMemoryView(memory(100 * MIB, 70 * MIB))?.level).toBe('warn');
    expect(deriveMemoryView(memory(100 * MIB, 90 * MIB))?.level).toBe('critical');
  });

  it('die Chip-Farbe folgt der Ampel', () => {
    expect(deriveMemoryView(memory(100 * MIB, 10 * MIB))?.color).toBe('default');
    expect(deriveMemoryView(memory(100 * MIB, 75 * MIB))?.color).toBe('warning');
    expect(deriveMemoryView(memory(100 * MIB, 95 * MIB))?.color).toBe('error');
  });
});
