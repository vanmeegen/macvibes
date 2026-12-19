# CLAUDE.md

Leitfaden für Agenten, die an **macvibes** arbeiten — einer lokalen
Vibe-Coding-Plattform: Claude-Code-Sessions laufen isoliert in
microsandbox-MicroVMs, mit Chat-Interface und Live-Preview (Lovable-artig).

Requirements mit Akzeptanzkriterien: [`REQUIREMENTS.md`](REQUIREMENTS.md).

## Architektur

Bun-Workspaces-Monorepo:

- **`apps/server`** — `Bun.serve` + GraphQL Yoga + Pothos, Drizzle auf
  `bun:sqlite`. Kern:
  - `core/` — Basisschicht ohne Abhängigkeiten nach oben: `errors`
    (DomainError), `workspaceService` (Volume-/Workspace-Layout),
    `gitService` (git-Wrapper), `processSupervisor` (generischer
    Prozess-Watchdog für Dev-Server, oMLX und die optionale LiteLLM-Bridge), `vmTokens` und
    `vmContract` (Host↔VM-Vertragskonstanten).
  - `preview/` — geteiltes Preview-Status-Vokabular zwischen Host und
    VM-Daemon (`status`, `monitStatus`, `httpProbe`); bewusst importfrei
    (Fan-Out 0), weil es ins VM-Bundle gebündelt wird.
  - `sandbox/` — `SandboxManager` (Lifecycle: Grace/Idle/LRU), `SandboxProvider`
    (Interface) mit `ProcessSandboxProvider` (Host, für Dev/Tests) und
    `MicrosandboxSandboxProvider` (echte MicroVMs). `baselineService` friert
    Template-Snapshots ein, `portService` mappt Preview-Ports.
    `vmServices` erzeugt die In-VM-Supervisor-Konfiguration (tini + monit),
    der Agent-Daemon liest monit **in der VM** und pusht den Preview-Status
    über seinen WebSocket (`agent/daemon/previewStatusReporter`,
    `previewStatusPush`, ADR 0001); `previewStatusPoller` ergänzt host-seitig
    die HTTP-Probe. (Der frühere `previewSupervisor`
    ist der generische `core/processSupervisor` und läuft nur noch im
    `ProcessSandboxProvider` und im `modelServerService`.)

  Die Schichtung (core/preview/db als Basis, darüber sandbox+agent, dann
  services, schema, http) erzwingt ein **Architektur-Gate** im Lint
  (oxlint mit `eslint-plugin-boundaries` als JS-Plugin, Regelmatrix mit
  Begründungen in `oxlint.config.ts`): Schichtverletzungen brechen `bun run ci`.

  **Sandbox-/Preview-Schnittstelle (sauber gekapselt):** PID 1 der MicroVM ist
  ein **In-VM-Supervisor** (`tini -s` als Reaper + `monit`, Konfiguration aus
  `vmServices.ts`), der **zwei Services** startet, überwacht und bei Crash neu
  startet: den **Dev-Server** und den **Agent-Daemon**. Kein host-seitiger
  Watchdog, kein `msb exec` im Agent-Pfad. monit macht die geduldige
  **Startphase** (Port-Health-Check erst nach `30 cycles`), **Crash-Recovery**
  (Neustart) und **Crash-Loop-Schutz** (`5 restarts within 40 cycles →
unmonitor` ≙ `failed`). Der Host **liest** den Status nur: der
  Agent-Daemon fragt monit lokal in der VM ab und pusht `preview-status` über
  seine WebSocket-Verbindung (ADR 0001 — kein monit-Port-Mapping mehr), dazu
  kommt eine HTTP-Probe des Hosts auf den Preview-Port — `ready` gilt erst,
  wenn der Dev-Server wirklich HTTP beantwortet (monit sieht nur den Prozess);
  bleiben die Pushes aus, entscheidet allein die Probe. Der einzige Vertrag zum Template
  ist `devCommand` + `previewPort` + PORT-Env aus `templates.json` — kein
  template-spezifischer Code in der Plattform. Der Preview-Status
  (`starting`/`ready`/`restarting`/`failed`/`stopped`) fließt über GraphQL
  (`Project.previewStatus`) ins UI-Overlay.

  **Preview-Gateway (`http/previewGateway.ts`):** Jede Preview läuft auf einem
  dynamisch allokierten hohen VM-Port, der **nur an `127.0.0.1` gebunden** ist
  (H1) — von außen also grundsätzlich nicht erreichbar. Deshalb
  reverse-proxied ein **Gateway auf einem festen Port** (`MACVIBES_PREVIEW_GATEWAY_PORT`,
  Default 4173) alle Previews. Es ist der **einzige** Weg zur Preview und
  erzwingt damit unumgehbar die Session-Prüfung (F19) und das Entfernen des
  Session-Cookies auf dem Weg in die VM (F2). Die iframe-URL ist `http://<host>:4173/p/<projectId>/`;
  das Gateway routet per **Referer** (parallelfest), sonst **Cookie**, zur
  richtigen VM (HTTP + HMR-WebSocket). Die Preview behält ihre eigene Origin →
  keine kaputten absoluten Asset-Pfade, kein Template-Eingriff. Für Remote muss
  nur dieser eine Port geforwardet werden.

  **Agent-Transport (Daemon in der VM):** Der Agent-Daemon (`agent/daemon/`,
  gebündelt und ro in die VM gemountet) hält **eine langlebige Agent-SDK-
  `query()`** im Streaming-Input-Modus (Konversationszustand lebt im Prozess,
  kein `--resume` pro Turn). Er **wählt sich ausgehend** über
  `host.microsandbox.internal` ins Host-`AgentGateway` (WebSocket, Token-Auth
  wie der Credential-Proxy) — kein Port-Forwarding in die VM. Turn-Kommandos
  gehen über die stehende Verbindung; Abbruch ist ein sauberer SDK-`interrupt()`
  (kein Prozess-Kill, Session bleibt intakt). Ein `turn-started`-ACK +
  Ping/Pong-Heartbeat härten gegen msb-NAT (verschluckt FIN/RST).
  - `agent/` — `AgentRunner`-Interface: `DaemonAgentRunner` (VM-Daemon über das
    WS-Gateway, der Produktivpfad), `ClaudeAgentRunner` (Host, Dev ohne msb),
    `FakeAgentRunner` (Tests). `agent/daemon/` ist der In-VM-Daemon,
    (`main` = Verdrahtung, `gatewayConnection` = Anmeldung/Heartbeat/Reconnect,
    `daemonSession` = Turns), `agentGateway` die Host-Gegenstelle,
    `sdkMessageMapping` (`agentEventsFromMessage`) mappt SDK-Messages auf
    `AgentEvent`s — für Daemon UND Host-Runner; `appendPrompt` ist die
    gemeinsame Zusatz-System-Anweisung, `vmAgentEnv` baut die VM-Umgebung.
  - `services/` — `chatService` (Turn-Queue, Retry, Stop/Steering) mit seinen
    Teilen unter `services/chat/` (`chatEventBus`, `chatMessageStore`,
    `turnAttempt`, `configWarmup`), `projectsService`, `projectSessionService`,
    `authService`, `uploads/` (Datei-Uploads: Prüfung + Ablage, s. u.),
    `autoCommitService` (ein `createAutoCommitter` für alle
    automatischen Commits), `modelServerService` (oMLX + optionale
    LiteLLM-Bridge mitstarten), `mirrorService`.
    (`gitService` — Orphan-Branch pro Projekt im Bare-Repo — und
    `workspaceService` liegen in `core/`.)
  - `schema/` — GraphQL, nach Themen geschnitten: `types`, `guards`
    (requireUser/requireAdmin, Rate-Limit), `authSchema`, `projectsSchema`,
    `chatSchema`; `index` legt nur die Wurzeltypen an.
  - `http/anthropicProxy` — Credential-Proxy: die VM sieht nie einen Token.
  - `testing/` — geteilte Test-Hilfen (DB, Temp-Verzeichnisse, Fixtures) für
    die Tests aller Schichten.

- **`apps/web`** — React + MobX + MUI, gebaut mit Vite+ (`vp dev`/`vp build`/
  `vp test`; Vite 8 + Vitest aus `vite-plus`, Test-Importe aus
  `vite-plus/test`). Presentation-Model-Pattern:
  Stores/Models unter `models/` (u. a. `ChatPageModel` für den Lebenszyklus
  der Chat-Seite, `AdminUsersStore`, `NameDialogModel`), logikfreie Seiten
  unter `pages/` mit ihren Teil-Komponenten in `pages/chat/`, `pages/projects/`
  und `pages/components/`.
- **`packages/shared`** — Zod-Schemas, Branch-Slugify,
  Shutdown-Fristen; die Schemas validieren serverseitig autoritativ, das Web
  importiert sie derzeit nicht. Der Einstieg `@macvibes/shared/node` trägt die
  Node-only-Helfer, die Server UND Skripte teilen (`macvibesHomeDir`,
  `parseEnvFile`, `supportsPosixModes`).
- **`templates/`** — Projekt-Vorlagen (NICHT Teil der Workspaces), dynamisch
  aus `templates.json` gelesen. `pwa` ist Bun-nativ (kein Vite; Oxlint, Oxfmt
  und `tsc`), `fullstack` spiegelt den macvibes-Stack, das Frontend mit Vite+
  (`vp`: Vite 8, Vitest, Oxlint, Oxfmt, tsrs-Typecheck). Beide laufen unter
  Bun allein. `cloudflare` ist kostenlos bei Cloudflare deploybar (Worker +
  GraphQL + D1; der Worker läuft in workerd, nicht Bun); dessen Toolchain
  (`cf`, Vite+) braucht echtes Node ≥ 22.18: das Template bringt Node als
  `optionalDependency` selbst mit — die VM bleibt Bun-only. Alle drei
  formatieren sich mit Oxfmt und stehen deshalb in der `.prettierignore`.

Datenfluss: Projekt anlegen → Orphan-Branch `<user>/<slug>` im lokalen
Bare-Repo `~/macvibes/macvibes-apps.git` → beim Öffnen forkt die VM den
Template-Baseline-Snapshot (bootet unter tini+monit) → der Agent-Daemon in der
VM wählt sich ins Host-Gateway ein → Agent (Claude Code via Agent SDK) arbeitet
in der VM, API über den Host-Proxy → jeder Turn wird auto-committet → optional
GitHub-Mirror.

## Konventionen (verbindlich)

- **TDD, test-first:** Erst der fehlschlagende Test (Assertions rot, Code
  kompiliert — also Stubs mit Default-Rückgaben), dann die Implementierung,
  dann grün. Akzeptanzkriterien aus dem PRD als Playwright-E2E.
- **Presentation-Model:** UI-Komponenten logikfrei, alle Logik in MobX-Stores;
  `observer` statt React-State-Hooks für Logik.
- **API ausschließlich GraphQL**, kein REST (Ausnahme: der Anthropic-Proxy).
- **Strikte Typen** (siehe `tsconfig.base.json`), keine verschluckten
  Exceptions — jeder `catch` loggt / meldet / gibt ein Result zurück.
- **Selektion in E2E nur über `data-testselector`**, nie über übersetzte Strings.
- **Änderungen an Turn-Handling, Agent-Transport oder VM-Lebenszyklus:**
  zusätzlich `bun run stress` und den Echt-VM-Test
  (`MACVIBES_TEST_MSB=1 bun test src/sandbox/__tests__/daemonTransport.msb.test.ts`
  in `apps/server`) — die CI startet keine VMs. Der Integrationstest
  `hostDaemonIntegration.test.ts` verdrahtet Host und Daemon ohne VM und läuft
  in der CI mit.
- **Vor jedem Commit `bun run ci`** (lint + typecheck + test). Nach jedem
  fertigen, grünen Teil committen (deutsche, aussagekräftige Message).

## Befehle

```bash
bun install                # Dependencies
bun run dev                # Web (5173, MACVIBES_WEB_PORT) + Server (4000, PORT) parallel, Dev-Modus
bun run ci                 # lint + typecheck + alle Unit-/Integrationstests
bun --filter='@macvibes/web' run e2e   # Playwright-E2E (nutzt Prozess-Provider + Fake-Agent)
bun --filter='@macvibes/web' run e2e:live  # Live-Walkthrough gegen LAUFENDEN Server (echte VMs + Claude; Zugangsdaten via MACVIBES_LIVE_USER/_PASS, s. e2e-live/)
bun run baselines          # Template-Baseline-Snapshots (neu) bauen — nach Template-Änderungen
bun run stress             # Stress-Suite (VM-Lebenszyklus, Turn-Handling): eigene Testinstallation auf Port 4100 (MACVIBES_STRESS_PORT weicht aus), echte VMs + Claude, ~3 min — s. docs/haertung-turn-und-vm-2026-11.md
bun run start              # Produktion: Web bauen + Server (liefert dist aus, LAN)
```

## Overrides in der Root-`package.json`

Beide stammen aus `bun audit` und können weg, sobald die Elternpakete selbst
nachziehen — danach `bun audit` prüfen:

- `@hono/node-server`: das MCP-SDK (über das Agent SDK) erlaubt auch
  verwundbare Stände; der Override hebt auf den ersten sauberen.
- `esbuild`: `drizzle-kit` zieht über das eingestellte `@esbuild-kit` noch
  ein altes esbuild. Nach einem `drizzle-kit`-Update `bun run db:generate`
  gegenprüfen („nothing to migrate“).

## Sandbox / VM (microsandbox)

- **Bun ist auf eine exakte Version gepinnt.** Maßgeblich ist `BUN_PIN` in
  `scripts/lib/doctorState.ts`; dieselbe Version steht im VM-Image
  (`oven/bun:<Version>` in `config.ts`), bei `@types/bun` in allen Manifesten,
  in `.github/workflows/ci.yml` und auf dem Host (`brew pin bun`).
  NICHT upgraden ohne Test aller Sandbox-/Agent-Pfade (CI, E2E, Echt-VM-Test,
  Live-Suite). Ein früherer Versionssprung hat z. B. das Socket-Verhalten nach
  einem Close geändert (ECONNRESET beim Nachschreiben).
- **microsandbox ist auf eine exakte Version gepinnt** (maßgeblich:
  `apps/server/package.json`) — npm-Paket, die Plattform-Pakete
  (`@superradcompany/microsandbox-*`, stehen dort als `optionalDependencies`,
  weil das npm-Paket sie nicht mehr selbst mitbringt) UND
  die Laufzeit unter `~/.microsandbox` gehören zusammen: eine vollständige
  Laufzeit im Home gewinnt gegen die aus `node_modules`, auch wenn sie älter
  ist. Ein Upgrade migriert die Datenbank unter `~/.microsandbox` unumkehrbar
  — vorher das Verzeichnis sichern. Proben nie gegen eine KOPIE des Homes
  ohne die Pfade in deren `db/msb.db` umzuschreiben: die Datenbank merkt sich
  absolute Pfade der Snapshots und löscht sonst im Original.
- Ein macvibes-Snapshot ist eine **Snapshot-Gruppe** gleichen Namens mit
  genau einem Stand. Baselines aus älteren microsandbox-Versionen
  (Einzelstände ohne Gruppe) starten weiter, bis `bun run baselines` sie
  ersetzt.
- `msb` muss installiert sein (`brew install superradcompany/tap/microsandbox`).
  Ohne `msb` fällt der Server automatisch auf den Prozess-Provider zurück
  (kein VM-Isolat — nur Dev). Erzwingen: `MACVIBES_SANDBOX=microsandbox|process`.
- **Dependencies überleben VM-Neustarts per Delta-Install (ADR 0002):**
  `node_modules` ist ein Symlink in den ephemeren Snapshot-Fork; ein `bun add`
  des Agenten landet nur in `bun.lock` (persistent, auto-committet). Beim
  Dev-Server-Start zieht `devserver-run.sh` das Delta per `bun install` nach
  (No-Op ~17 ms), gespeist aus dem persistenten Bun-Cache auf dem
  Projekt-Volume (`bun-cache`, gemountet als `/bun-cache`).
- **Baselines sind Pflicht** und nach jeder Template-Änderung neu bauen
  (`bun run baselines`): eine Builder-VM installiert `bun install`, das
  **Agent SDK** (`/opt/macvibes`) und **tini + monit** (In-VM-Supervisor) und
  friert das als `macvibes-tpl-<dir>`-Snapshot ein. Neue Projekte forken diesen
  Snapshot (Preview in ~2 s statt Install zur Laufzeit) — **ohne Baseline
  bootet keine Projekt-VM** (der Provider meldet das als klaren Fehler).
- VM-Netz: nur `allow@public` (bun/npm) + `allow@172.16.0.0/12` (Host-Gateway
  `host.microsandbox.internal` für den Credential-Proxy).

## HTTPS im LAN (Caddy, lokale CA)

Mikrofon/AudioWorklet & Co. brauchen einen Secure Context — im LAN heißt das
HTTPS. TLS terminiert ein **Caddy** vor den unveränderten http-Backends
(`~/macvibes/Caddyfile`, `local_certs`): `:443 → 4000` (Web/API inkl.
Gateway-WebSockets) und `:8443 → 4173` (Preview-iframe). Die VM-interne
Kommunikation (Agent-Daemon, Credential-/Egress-Proxy) bleibt bewusst http.
`MACVIBES_PREVIEW_GATEWAY_HTTPS_PORT` (hier 8443) sagt dem Frontend, dass es
die iframe-URL auf einer HTTPS-Seite über diesen Port bauen muss (sonst Mixed
Content). Dev-Modus: `:5443 → 5173` (Vite inkl. HMR). Caddy läuft als
Brew-Service (Autostart beim Login); das Storage ist in der Caddyfile auf
`~/macvibes/caddy-storage` gepinnt — sonst erzeugen verschiedene Startarten
VERSCHIEDENE Roots mit gleichem CN (Live-Befund 2026-07-17). Geräte müssen
der lokalen CA einmalig vertrauen: Mac `caddy trust`; iPad das Root-Zertifikat
(`~/macvibes/caddy-storage/pki/authorities/local/root.crt`)
installieren + unter Zertifikatsvertrauen aktivieren.

## Windows (Stufe 1 portiert, Stand 2026-08-05)

`bun run ci`, `bun run dev`/`shutdown` (Bun-TS-Skripte) und der
Prozess-Provider laufen nativ unter Windows 11; die CI-Matrix in
`.github/workflows/ci.yml` (macOS + Windows + E2E) ist seit `27935bf`
**Pflicht** (kein `continue-on-error` mehr).
Leitprinzip aus `docs/windows-portierung-plan.md`: **plattformneutrale
Mechanismen statt `process.platform`-Weichen** (`bun exec` + `tree-kill` in
`core/exec.ts`, Feature-Detection in `packages/shared/src/node/fsCapabilities.ts`) — bitte
beibehalten. Wichtig:

- **Bun-Pin** (s. o.) unter Windows via winget/scoop (kein brew).
- **MicroVMs (Stufe 2) noch nicht produktiv:** der Baseline-Bau scheiterte
  unter Windows an msb-Bug #1218 (`cp` auf ro-Mounts meldet EACCES beim
  close). Upstream ist der Fix laut Changelog seit August 2026
  veröffentlicht; mit der gepinnten Version ist der Baseline-Bau unter
  Windows aber noch nicht nachgetestet. Die VM-Integrationstests
  überspringen sich dort deshalb weiterhin.
- Defender legt beim ersten Preview-Port **stille Block-Regeln** für die
  `msb.exe` aus `node_modules` an — Allow-Regel per elevated `netsh` setzen
  (Details in `docs/windows-portierung.md`, Stufe 0).
- git-Härtung nutzt BEWUSST `/dev/null`/`/bin/false` auch unter Windows
  (MSYS-Git übersetzt sie; `os.devNull` wird von git abgelehnt — siehe
  Kommentar in `core/gitService.ts`).

## Modelle im Chat-Dropdown

Die Anthropic-Modelle sind Konfiguration: `~/macvibes/claude-models.json`
ersetzt die eingebaute Liste aus `agent/agentModel.ts` (erster Eintrag =
Default für neue Projekte, `"zuletzt": true` = Listenende). Das lokale Modell
bleibt Code, weitere Anbieter stehen in `~/macvibes/models.json`. Gelesen wird
immer über `effectiveAgentModel` — ein Modell außerhalb des Katalogs wird zum
Default. Der Spalten-Default von `projects.agent_model` ist Altbestand und
bleibt: ein Tabellen-Neubau in SQLite löscht über die Fremdschlüssel alle
Chat-Nachrichten (s. `drizzle/0006_modelle_5_5.sql`).

## Datei-Uploads im Chat

Der Nutzer hängt Dateien an eine Nachricht (docx, xlsx, pptx, PDF,
JPEG/PNG/GIF/WebP, SVG; alte Office-Binärformate bewusst nicht).

- **Erst prüfen, dann freigeben** (`services/uploads`): Upload per
  GraphQL-Multipart (`uploadAttachment`) → Quarantäne
  (`<Home>/upload-quarantine`, nirgends gemountet) → `uploadCheck` → erst
  dann `<Volume>/uploads/<id>/<Name>`, nur lesbar. Der Typ kommt aus dem
  Inhalt; abgelehnt wird mit Begründung, repariert wird nichts. Es ist
  **kein Virenscanner**, und die PDF-/SVG-Prüfung ist eine Mustersuche.
  Der Host interpretiert nur Kopfdaten und das ZIP-Verzeichnis — geöffnet
  werden Dateien ausschließlich in der VM.
- **Nicht im Workspace:** Uploads liegen neben dem Workspace und sind als
  `/uploads` **read-only** gemountet (`UPLOADS_GUEST_DIR`). Im Workspace
  landeten sie im Auto-Commit und im Mirror. Soll eine Datei Teil der App
  werden, kopiert der Agent sie ins Projekt.
- **Weg zum Modell** (`agent/attachments`, geteilt von Daemon und
  Host-Runner): der Prompt nennt die Pfade; kleine Rasterbilder kommen
  zusätzlich als Bildblock mit (knapp gedeckelt in `uploadStore` — ein
  Bildblock bleibt für jede Folgerunde im Verlauf, der Proxy erlaubt 32 MB
  pro Request). Alles andere öffnet der Agent selbst (Read, Skripte).
- **Bindung über die turnId** (`chat_attachments.turn_id`): so finden
  Wiederholungsversuch und wieder aufgenommener Turn ihre Anhänge.
- Grenzen und Typen: `packages/shared/src/domain/uploads.ts` (das Web
  importiert `@macvibes/shared/uploads`, ohne zod mitzuziehen).
- Die Baseline bringt `poppler-utils` mit (seitenweises PDF-Lesen) — nach
  dem Update einmal `bun run baselines`.

## Credentials

Der Agent in der VM erreicht die Claude API nur über den Host-Proxy. In
`apps/server/.env` (siehe `.env.example`, ist gitignored):

- `CLAUDE_CODE_OAUTH_TOKEN` (via `claude setup-token`) — bevorzugt, oder
- `ANTHROPIC_API_KEY`.

Der Token verlässt den Host nie und landet nie in einer Sandbox.

<!-- groma:start -->

## Groma

This project uses Groma. Before you scan, inspect, or curate architecture, or change files for a Backlog task, run `groma agent-instructions` and read the guide it names for that job. When it reports a first scan, ask the user whether they want you to curate the architecture. Do not edit Groma-owned architecture files directly.
<!-- groma:end -->
