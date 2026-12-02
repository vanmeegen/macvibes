/**
 * `bun run groma [-- <groma-Argumente>]` — startet groma.md für dieses Repo.
 *
 * Ohne Argumente: `groma web` (Scan + Karte im Browser). Mit Argumenten
 * werden sie durchgereicht, z. B. `bun run groma -- scan` oder
 * `bun run groma -- lint`.
 *
 * Vor dem Start ergänzt das Skript den TypeScript-Scanner um die fehlenden
 * Standardbibliotheken (s. lib/gromaLibs) — ohne sie bleibt der Scan an den
 * Bun-Typen hängen. Der Schritt ist idempotent und nach jedem Scanner-Update
 * erneut nötig (neuer Cache-Ordner), deshalb läuft er bei jedem Start mit.
 */
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ergaenzeScannerLibs, findeLibVerzeichnis, scannerVerzeichnisse } from './lib/gromaLibs';

const repoWurzel = join(import.meta.dir, '..');
const gromaHome = join(homedir(), '.groma');
const plattform = `${process.platform}-${process.arch}`;

const libVerzeichnis = findeLibVerzeichnis(repoWurzel);
const scanner = scannerVerzeichnisse(gromaHome, plattform);

if (libVerzeichnis === null) {
  console.warn(
    'groma: kein TypeScript-Plattformpaket unter node_modules/@typescript gefunden ' +
      '(erst `bun install`). Der Scan kann an den Bun-Typen hängen bleiben.',
  );
} else if (scanner.length === 0) {
  console.warn(
    `groma: noch kein TypeScript-Scanner für ${plattform} unter ${gromaHome} — ` +
      'nach der ersten Scanner-Installation `bun run groma` erneut starten.',
  );
} else {
  for (const { ziel, kopiert } of ergaenzeScannerLibs(libVerzeichnis, scanner)) {
    if (kopiert > 0) console.log(`groma: ${kopiert} lib-Dateien ergänzt in ${ziel}`);
  }
}

const argumente = process.argv.slice(2);
const kommando = ['groma', ...(argumente.length > 0 ? argumente : ['web'])];

if (Bun.which('groma') === null) {
  console.error('groma: nicht installiert. Einmalig: npm i -g groma.md backlog.md');
  process.exit(1);
}

const prozess = Bun.spawn(kommando, {
  cwd: repoWurzel,
  stdio: ['inherit', 'inherit', 'inherit'],
});
process.exit(await prozess.exited);
