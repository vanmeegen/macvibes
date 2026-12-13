import {
  createSnapshot,
  execShell,
  removeSandbox,
  SandboxRuntimeError,
  snapshotExists,
  startSandbox,
  stopSandbox,
  waitForSandboxReady,
} from './msbClient';

/**
 * Template-Baselines (R9/PRD „Template-Baselines"): pro Template wird einmal
 * eine MicroVM eingefroren (Disk-Snapshot, „local fork-by-copy") mit fertig
 * installierten node_modules, dem Agent SDK (/opt/macvibes) und tini+monit
 * (In-VM-Supervisor). Neue Projekte forken die Baseline — kein Install zur
 * Laufzeit, Preview in Sekunden. Ohne Baseline bootet keine Projekt-VM.
 */

const BUILDER_SANDBOX = 'macvibes-baseline-builder';

export function baselineSnapshotName(templateDir: string): string {
  return `macvibes-tpl-${templateDir}`;
}

export async function baselineExists(templateDir: string): Promise<boolean> {
  return snapshotExists(baselineSnapshotName(templateDir));
}

export interface BuildBaselineOptions {
  templatesDir: string;
  templateDir: string;
  image: string;
  /**
   * Zielname des Snapshots. Default: `macvibes-tpl-<templateDir>`.
   * Tests MÜSSEN einen isolierten Namen setzen, sonst überschreiben sie die
   * echte Produktions-Baseline (die dann leere node_modules hätte).
   */
  snapshotName?: string;
}

/**
 * Ziel-Snapshotname für einen Baseline-Bau: der explizite Override, sonst der
 * Produktionsname. Reine Funktion — der Override ist der Mechanismus, mit dem
 * Tests die Produktions-Baselines isoliert halten (Regression 2026-07-04).
 */
export function resolveBaselineSnapshotName(options: {
  templateDir: string;
  snapshotName?: string;
}): string {
  return options.snapshotName ?? baselineSnapshotName(options.templateDir);
}

/** Frist für das geordnete Ende der Builder-VM vor dem Einfrieren. */
const BUILDER_STOPP_FRIST_MS = 15_000;

/** Baut/erneuert den Baseline-Snapshot eines Templates (bun install in der VM). */
export async function buildTemplateBaseline(options: BuildBaselineOptions): Promise<void> {
  const snapshotName = resolveBaselineSnapshotName(options);
  const templatePath = `${options.templatesDir}/${options.templateDir}`;

  // Builder-VM: Template read-only mounten, VM-lokal kopieren und installieren.
  await startSandbox({
    name: BUILDER_SANDBOX,
    image: options.image,
    workdir: '/',
    cpus: 2,
    memoryMib: 2048,
    // Die Builder-VM braucht keine Preview; Port 0 = kein Mapping.
    previewHostPort: 0,
    previewGuestPort: 0,
    mounts: [{ host: templatePath, guest: '/src', readonly: true }],
    // PID 1 muss auf SIGTERM hören: seit microsandbox 0.7 wartet das Stoppen
    // auf ein geordnetes Ende, und ein nacktes `sleep` als PID 1 ignoriert das
    // Signal — die VM müsste dann hart beendet werden, kurz bevor ihre Platte
    // eingefroren wird.
    command: ['/bin/sh', '-c', "trap 'exit 0' TERM; while :; do sleep 1; done"],
    // Wie vorher (CLI ohne --net-rule): der Bau braucht apt und das
    // npm-Registry. Die VM läuft ohne Agent und nur während des Baus.
    network: 'unrestricted',
  });

  // Der Builder braucht dieselbe Ready-Wartezeit wie Projekt-VMs: `msb run -d`
  // kehrt zurück, bevor der Gast-exec-Endpunkt steht — ein sofortiges exec
  // stirbt sonst intermittierend mit "exec session ended without exit event"
  // (live getroffen beim Daemon-Integrationstest, 2026-07-06).
  await waitForSandboxReady(BUILDER_SANDBOX);

  // Ein exec pro Schritt statt eines Mega-Befehls: kurze exec-Sessions sind
  // bei msb deutlich robuster, und ein Fehler ist dem Schritt zuordenbar.
  // Alle Schritte sind PFLICHT: ohne SDK/tini/monit bootet keine Projekt-VM
  // (Daemon-Transport ist der einzige Agent-Pfad, docs/archiv/architektur.md).
  const steps: { beschreibung: string; script: string }[] = [
    {
      // Das gemountete Daemon-Bundle (/opt/macvibes/bin/main.js) löst das SDK
      // von /opt/macvibes auf; die Claude-CLI bringt das SDK selbst mit.
      beschreibung: 'Agent SDK nach /opt/macvibes',
      script:
        'mkdir -p /opt/macvibes && cd /opt/macvibes && printf %s "{}" > package.json && ' +
        'bun add @anthropic-ai/claude-agent-sdk >/dev/null 2>&1',
    },
    {
      beschreibung: 'tini + monit (In-VM-Supervisor, PID 1) installieren',
      script:
        'apt-get update -qq >/dev/null 2>&1 && apt-get install -y -qq tini monit >/dev/null 2>&1',
    },
    {
      // Lange PDFs liest das Read-Tool seitenweise und rendert die Seiten mit
      // `pdftoppm` — ohne poppler scheitert jeder Seitenbereich. Die
      // apt-Listen stammen aus dem Schritt davor.
      beschreibung: 'poppler-utils (PDF-Seiten für hochgeladene Dokumente) installieren',
      script: 'apt-get install -y -qq --no-install-recommends poppler-utils >/dev/null 2>&1',
    },
    {
      // node_modules vom Host ausschließen — die VM installiert selbst (Linux-Artefakte).
      beschreibung: 'Template kopieren + Dependencies installieren',
      script:
        'mkdir -p /baseline/work && cp -r /src/. /baseline/work && rm -rf /baseline/work/node_modules && ' +
        'cd /baseline/work && bun install --silent && mkdir -p node_modules',
    },
    {
      // Alles auf die Platte, bevor die VM stoppt und eingefroren wird.
      beschreibung: 'Platte synchronisieren',
      script: 'sync',
    },
  ];

  try {
    for (const step of steps) {
      try {
        await execShell(BUILDER_SANDBOX, step.script);
      } catch (error) {
        throw new SandboxRuntimeError(
          `Baseline-Schritt „${step.beschreibung}" fehlgeschlagen: ${String(error)}`,
          error,
        );
      }
    }
    // Mehr Geduld als bei Projekt-VMs: diese Platte wird gleich eingefroren,
    // ein hartes Beenden soll hier die Ausnahme bleiben.
    await stopSandbox(BUILDER_SANDBOX, { fristMs: BUILDER_STOPP_FRIST_MS });
    await createSnapshot(snapshotName, BUILDER_SANDBOX);
  } finally {
    // Erst stoppen, dann entfernen: scheitert ein Bau-Schritt, läuft die
    // Builder-VM noch — msb entfernt keine laufende Sandbox, und sie bliebe
    // als Waise zurück (und blockierte den nächsten Baseline-Bau). Im
    // Erfolgsfall ist sie schon gestoppt; ein zweites Stoppen ist harmlos.
    try {
      await stopSandbox(BUILDER_SANDBOX);
    } catch (error) {
      console.error(`Builder-Sandbox konnte nicht gestoppt werden:`, error);
    }
    try {
      await removeSandbox(BUILDER_SANDBOX);
    } catch (error) {
      console.error(`Builder-Sandbox konnte nicht entfernt werden:`, error);
    }
  }
}

/**
 * Bootstrap-Script des Baseline-Forks: verlinkt ALLE `node_modules` der
 * Baseline an ihre relativen Pfade im Workspace — nicht nur das Root.
 * Workspaces-Templates (z. B. fullstack) haben zusätzlich `apps/<x>/node_modules`
 * (dort liegen u. a. die .bin-Einträge wie `vite`); ohne diese Links scheitert
 * der Dev-Server mit "command not found" in einer Restart-Schleife.
 * Innere node_modules (z. B. node_modules/.bun/node_modules) werden übersprungen
 * — sie sind über den Root-Link erreichbar. Template-agnostisch; Basis-Pfad per
 * MV_BASELINE übersteuerbar (Tests).
 */
export const baselineBootstrapScript =
  `BASE="\${MV_BASELINE:-/baseline/work}"; ` +
  `find "$BASE" -maxdepth 3 -name node_modules -type d 2>/dev/null | while IFS= read -r d; do ` +
  `rel="\${d#"$BASE"/}"; ` +
  `case "$rel" in *node_modules/*) continue;; esac; ` +
  `if [ ! -e "$rel" ]; then mkdir -p "$(dirname "$rel")" 2>/dev/null; ln -s "$d" "$rel"; fi; ` +
  `done; true`;
