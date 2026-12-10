/**
 * Startet die optionale LiteLLM-Bridge (OpenAI-kompatible Anbieter hinter
 * einem Anthropic-Endpunkt) — macvibes ruft sie automatisch auf, sobald eine
 * `litellm.yaml` existiert; `bun run router` startet sie manuell. Das lokale
 * Modell braucht sie NICHT: es läuft direkt auf oMLX.
 *
 *   Endpunkt:  http://localhost:8787/v1/messages  (Anthropic-Format)
 *   Backends:  laut `model_list` der Config (Cloud-Anbieter, optional oMLX)
 *
 * Plattformneutral (docs/windows-portierung-plan.md, P7): venv-Layout
 * (bin/ vs. Scripts/) und Python-Suche per Feature-Detection statt
 * Plattform-Weiche. Die Python-venv lebt AUSSERHALB des Repos
 * (~/macvibes/local-router-venv) und wird beim allerersten Start automatisch
 * angelegt (dauert einmalig ~1–2 min). LiteLLM ist fest gepinnt
 * (litellmVersion.ts); weicht die installierte Version ab, wird beim Start
 * die gepinnte nachinstalliert.
 *
 * Absicherung (bridgeKey.ts): die Bridge startet nur mit dem Master-Key aus
 * `<macvibesHome>/litellm.key`; eine alte Config mit `master_key: null` wird
 * dabei auf die Env-Variable umgestellt.
 *
 * Config-Datei: die mitgelieferte `litellm_config.yaml` liegt bei einer
 * Homebrew-Installation in `<libexec>` und wird bei jedem `brew upgrade`
 * ersetzt — nutzereigene Router-Config gehört deshalb nach
 * `<macvibesHome>/litellm.yaml` (oder explizit via
 * MACVIBES_LITELLM_CONFIG; alter Name MACVIBES_LOCAL_ROUTER_CONFIG gilt weiter).
 * Auflösung: configPath.ts.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { macvibesHomeDir } from '@macvibes/shared/node';
import {
  BRIDGE_KEY_ENV,
  bridgeKeyPfad,
  bridgeKeySicherstellen,
  masterKeyNullMigriert,
} from './bridgeKey';
import { firstSetEnv, resolveBridgePort } from './bridgePort';
import { resolveRouterConfigPath } from './configPath';
import { LITELLM_VERSION, brauchtLitellmInstallation, litellmInstallSpec } from './litellmVersion';

const hier = import.meta.dir;
const port = resolveBridgePort({
  portEnv: firstSetEnv(process.env, 'MACVIBES_LITELLM_PORT', 'MACVIBES_LOCAL_ROUTER_PORT'),
  urlEnv: process.env['MACVIBES_LITELLM_URL'],
});
const macvibesHome = macvibesHomeDir();
const venv = join(macvibesHome, 'local-router-venv');
// Upgrade-feste Bridge-Config: MACVIBES_LITELLM_CONFIG >
// <macvibesHome>/litellm.yaml > mitgelieferte Datei — Begründung in configPath.ts
// (die mitgelieferte liegt bei einer Installation in libexec und überlebt kein
// brew upgrade).
const configPfad = resolveRouterConfigPath({
  envPath: firstSetEnv(process.env, 'MACVIBES_LITELLM_CONFIG', 'MACVIBES_LOCAL_ROUTER_CONFIG'),
  macvibesHome,
  bundledDir: hier,
});

/** venv-Binary per Layout-Detection: POSIX `bin/`, Windows `Scripts/`. */
function venvBinary(name: string): string | null {
  for (const kandidat of [join(venv, 'bin', name), join(venv, 'Scripts', `${name}.exe`)]) {
    if (existsSync(kandidat)) return kandidat;
  }
  return null;
}

async function lauf(cmd: string[], beschreibung: string): Promise<void> {
  const proc = Bun.spawn(cmd, { stdout: 'inherit', stderr: 'inherit' });
  if ((await proc.exited) !== 0) {
    console.error(`${beschreibung} schlug fehl (${cmd.join(' ')})`);
    process.exit(1);
  }
}

/**
 * Installierte LiteLLM-Version der venv, null = nicht installiert. Ein
 * Exit ≠ 0 ist hier das erwartete Ergebnis „fehlt“ (PackageNotFoundError),
 * kein verschluckter Fehler — die Installation folgt direkt danach.
 */
async function installierteLitellmVersion(venvPython: string): Promise<string | null> {
  const proc = Bun.spawn(
    [venvPython, '-I', '-c', "import importlib.metadata as m; print(m.version('litellm'))"],
    { stdout: 'pipe', stderr: 'pipe' },
  );
  const [ausgabe, code] = await Promise.all([new Response(proc.stdout).text(), proc.exited]);
  return code === 0 ? ausgabe.trim() : null;
}

if (venvBinary('python') === null) {
  console.log(`LiteLLM-venv fehlt — lege sie einmalig an unter ${venv} …`);
  const python = ['python3.11', 'python3', 'python']
    .map((name) => Bun.which(name))
    .find((pfad) => pfad !== null);
  if (python === undefined) {
    console.error('Kein Python gefunden (gesucht: python3.11, python3, python).');
    process.exit(1);
  }
  await lauf([python, '-m', 'venv', venv], 'venv anlegen');
  const neuesPython = venvBinary('python');
  if (neuesPython === null) {
    console.error(`venv unter ${venv} hat kein Python-Binary — Anlage unvollständig?`);
    process.exit(1);
  }
  await lauf(
    [neuesPython, '-m', 'pip', 'install', '--quiet', '--upgrade', 'pip'],
    'pip aktualisieren',
  );
}

const venvPython = venvBinary('python');
if (venvPython === null) {
  console.error(`venv unter ${venv} hat kein Python-Binary — Anlage unvollständig?`);
  process.exit(1);
}
const installiert = await installierteLitellmVersion(venvPython);
if (brauchtLitellmInstallation(installiert)) {
  console.log(
    installiert === null
      ? `Installiere LiteLLM ${LITELLM_VERSION} (gepinnt) …`
      : `LiteLLM ${installiert} → ${LITELLM_VERSION} (gepinnte Version) …`,
  );
  await lauf(
    [venvPython, '-m', 'pip', 'install', '--quiet', litellmInstallSpec()],
    'LiteLLM installieren',
  );
  console.log(`LiteLLM ${LITELLM_VERSION} installiert.`);
}

const litellm = venvBinary('litellm');
if (litellm === null) {
  console.error(`LiteLLM-Binary nicht gefunden unter ${venv} (bin/ oder Scripts/).`);
  process.exit(1);
}

// Kein `exec`-Ersatz nötig: der modelServerService beendet bei Bedarf den
// ganzen Prozessbaum (tree-kill); manuell gestartet reicht Ctrl+C.
console.log(`LiteLLM-Config: ${configPfad}`);
const migriert = masterKeyNullMigriert(await Bun.file(configPfad).text());
if (migriert.geaendert) {
  await Bun.write(configPfad, migriert.inhalt);
  console.log(
    `${configPfad}: 'master_key: null' auf os.environ/${BRIDGE_KEY_ENV} umgestellt ` +
      `(Key in ${bridgeKeyPfad(macvibesHome)}).`,
  );
}
// Derselbe Key, den der Server auf Bridge-Routen als x-api-key schickt (index.ts).
const bridgeKey = bridgeKeySicherstellen(macvibesHome);
const router = Bun.spawn([litellm, '--config', configPfad, '--port', port, '--host', '127.0.0.1'], {
  stdout: 'inherit',
  stderr: 'inherit',
  env: { ...process.env, [BRIDGE_KEY_ENV]: bridgeKey },
});
process.exit(await router.exited);
