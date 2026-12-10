import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ergaenzeScannerLibs, findeLibVerzeichnis, scannerVerzeichnisse } from '../gromaLibs';

let wurzel: string;

beforeEach(() => {
  wurzel = mkdtempSync(join(tmpdir(), 'groma-libs-'));
});

afterEach(() => {
  rmSync(wurzel, { recursive: true, force: true });
});

function lege(pfad: string, inhalt = ''): string {
  const voll = join(wurzel, pfad);
  mkdirSync(join(voll, '..'), { recursive: true });
  writeFileSync(voll, inhalt);
  return voll;
}

describe('findeLibVerzeichnis', () => {
  test('findet das lib-Verzeichnis des TypeScript-Plattformpakets', () => {
    lege('repo/node_modules/@typescript/typescript-darwin-arm64/lib/lib.es5.d.ts');
    expect(findeLibVerzeichnis(join(wurzel, 'repo'))).toBe(
      join(wurzel, 'repo/node_modules/@typescript/typescript-darwin-arm64/lib'),
    );
  });

  test('liefert null, wenn kein Plattformpaket installiert ist', () => {
    mkdirSync(join(wurzel, 'repo/node_modules'), { recursive: true });
    expect(findeLibVerzeichnis(join(wurzel, 'repo'))).toBeNull();
  });
});

describe('scannerVerzeichnisse', () => {
  test('liefert die dist-Verzeichnisse aller gecachten TypeScript-Scanner der Plattform', () => {
    const a = 'groma/cache/scanners/aaa/node_modules/@groma/scanner-typescript/dist/darwin-arm64';
    const b = 'groma/cache/scanners/bbb/node_modules/@groma/scanner-typescript/dist/darwin-arm64';
    lege(`${a}/tsc`);
    lege(`${b}/tsc`);
    lege('groma/cache/scanners/ccc/node_modules/@groma/scanner-react/dist/x.js');
    expect(scannerVerzeichnisse(join(wurzel, 'groma'), 'darwin-arm64').sort()).toEqual([
      join(wurzel, a),
      join(wurzel, b),
    ]);
  });

  test('liefert eine leere Liste, wenn es noch keinen Scanner-Cache gibt', () => {
    expect(scannerVerzeichnisse(join(wurzel, 'gibt-es-nicht'), 'darwin-arm64')).toEqual([]);
  });
});

describe('ergaenzeScannerLibs', () => {
  test('kopiert fehlende lib.*.d.ts und lässt die lib.d.ts des Scanners unangetastet', () => {
    const lib = join(wurzel, 'lib');
    lege('lib/lib.es5.d.ts', 'es5');
    lege('lib/lib.dom.d.ts', 'dom');
    lege('lib/lib.d.ts', 'typescript-eigene');
    lege('lib/tsc.js', 'kein lib');
    const ziel = join(wurzel, 'ziel');
    lege('ziel/lib.d.ts', 'scanner-eigene');

    expect(ergaenzeScannerLibs(lib, [ziel])).toEqual([{ ziel, kopiert: 2 }]);
    expect(readFileSync(join(ziel, 'lib.es5.d.ts'), 'utf8')).toBe('es5');
    expect(readFileSync(join(ziel, 'lib.dom.d.ts'), 'utf8')).toBe('dom');
    expect(readFileSync(join(ziel, 'lib.d.ts'), 'utf8')).toBe('scanner-eigene');
    expect(existsSync(join(ziel, 'tsc.js'))).toBe(false);
  });

  test('ist idempotent: ein zweiter Lauf kopiert nichts mehr', () => {
    const lib = join(wurzel, 'lib');
    lege('lib/lib.es5.d.ts', 'es5');
    const ziel = join(wurzel, 'ziel');
    mkdirSync(ziel, { recursive: true });

    ergaenzeScannerLibs(lib, [ziel]);
    expect(ergaenzeScannerLibs(lib, [ziel])).toEqual([{ ziel, kopiert: 0 }]);
  });
});
