/**
 * Ergänzt den TypeScript-Scanner von groma.md um die Standardbibliotheken.
 *
 * Hintergrund: `@groma/scanner-typescript` (≤ 0.2.6) liefert sein natives
 * `tsc` nur mit einer Stummel-`lib.d.ts` aus, die auf `es5`, `dom` usw.
 * verweist — die Dateien selbst fehlen. Sobald Platzhalter-Module im Programm
 * sind (bun-types: `declare module "*.txt"`), stürzt der Checker dort mit
 * einem Nullzeiger ab, und der Scan wartet danach für immer. Mit den
 * `lib.*.d.ts` aus dem ohnehin installierten TypeScript-Plattformpaket neben
 * dem Scanner-Binary läuft der Scan durch.
 *
 * Plattformneutral: nur node:fs/node:path, keine Shell.
 */
import { copyFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Die `lib.d.ts` des Scanners bleibt, wie sie ist; nur die Teilbibliotheken fehlen. */
const istTeilbibliothek = (name: string): boolean =>
  /^lib\..+\.d\.ts$/.test(name) && name !== 'lib.d.ts';

/** Unterverzeichnisse, oder leer, wenn es das Verzeichnis (noch) nicht gibt. */
function unterverzeichnisse(verzeichnis: string): string[] {
  if (!existsSync(verzeichnis)) return [];
  return readdirSync(verzeichnis, { withFileTypes: true })
    .filter((eintrag) => eintrag.isDirectory() || eintrag.isSymbolicLink())
    .map((eintrag) => join(verzeichnis, eintrag.name));
}

/**
 * Das lib-Verzeichnis des installierten TypeScript-Plattformpakets
 * (`node_modules/@typescript/typescript-<plattform>/lib`). Die lib-Dateien
 * sind plattformunabhängig, deshalb genügt das erste Paket, das sie enthält.
 */
export function findeLibVerzeichnis(repoWurzel: string): string | null {
  for (const paket of unterverzeichnisse(join(repoWurzel, 'node_modules', '@typescript'))) {
    const lib = join(paket, 'lib');
    if (existsSync(join(lib, 'lib.es5.d.ts'))) return lib;
  }
  return null;
}

/**
 * Die dist-Verzeichnisse aller gecachten TypeScript-Scanner für diese
 * Plattform (`<gromaHome>/cache/scanners/<hash>/…/dist/<plattform>`). groma
 * legt pro Scanner-Version einen eigenen Cache-Ordner an.
 */
export function scannerVerzeichnisse(gromaHome: string, plattform: string): string[] {
  return unterverzeichnisse(join(gromaHome, 'cache', 'scanners'))
    .map((cache) => join(cache, 'node_modules', '@groma', 'scanner-typescript', 'dist', plattform))
    .filter((dist) => existsSync(dist));
}

/**
 * Kopiert fehlende `lib.*.d.ts` in jedes Ziel. Vorhandene Dateien bleiben
 * unangetastet, ein zweiter Lauf kopiert also nichts.
 */
export function ergaenzeScannerLibs(
  libVerzeichnis: string,
  ziele: string[],
): { ziel: string; kopiert: number }[] {
  const libs = readdirSync(libVerzeichnis).filter(istTeilbibliothek);
  return ziele.map((ziel) => {
    const fehlend = libs.filter((name) => !existsSync(join(ziel, name)));
    for (const name of fehlend) copyFileSync(join(libVerzeichnis, name), join(ziel, name));
    return { ziel, kopiert: fehlend.length };
  });
}
