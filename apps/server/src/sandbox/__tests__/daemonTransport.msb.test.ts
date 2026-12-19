import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import type { Server } from 'bun';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { createVmTokenRegistry } from '../../core/vmTokens';
import { AGENT_GATEWAY_PATH, AgentGateway } from '../../agent/agentGateway';
import type { GatewaySocketData } from '../../agent/agentGateway';
import { buildDaemonBundle } from '../../agent/daemonBundle';
import { DaemonAgentRunner } from '../../agent/daemonRunner';
import type { AgentEvent } from '../../agent/events';
import { buildVmAgentEnv } from '../../agent/vmAgentEnv';
import { createAnthropicProxy } from '../../http/anthropicProxy';
import { startEgressProxy } from '../../http/egressProxy';
import type { EgressProxyHandle } from '../../http/egressProxy';
import { createTempDir, createTemplatesFixture, removeDir } from '../../testing/testUtils';
import { createProjectBranch, ensureBareRepo } from '../../core/gitService';
import { GUEST_WORKDIR, UPLOADS_GUEST_DIR } from '../../core/vmContract';
import { uploadsDirFor, workspaceDirFor } from '../../core/workspaceService';
import { baselineSnapshotName, buildTemplateBaseline } from '../baselineService';
import { MSB_HOST_ALIAS, MicrosandboxSandboxProvider } from '../microsandboxProvider';
import { execShell, msbAvailable, removeSnapshot } from '../msbClient';
import type { SandboxHandle } from '../provider';

/**
 * Integrationstest gegen ECHTES microsandbox für den Daemon-Transport
 * (Spike A+C, docs/archiv/architektur.md; docs/archiv/chatproblems.md-Empfehlung #3: die CI darf auf
 * dem kritischen Pfad nicht blind bleiben). Bewusst gated — er baut eine
 * Baseline inkl. apt-Installation und dauert mehrere Minuten:
 *
 *   MACVIBES_TEST_MSB=1 bun test daemonTransport.msb
 *
 * Der Turn-/Interrupt-Teil läuft zusätzlich nur mit echten Credentials
 * (CLAUDE_CODE_OAUTH_TOKEN oder ANTHROPIC_API_KEY, z. B. via apps/server/.env).
 */

const enabled = Bun.env.MACVIBES_TEST_MSB === '1' && (await msbAvailable());
const oauthToken = Bun.env.CLAUDE_CODE_OAUTH_TOKEN ?? null;
const apiKey = Bun.env.ANTHROPIC_API_KEY ?? null;
const hasCredentials = oauthToken !== null || apiKey !== null;

const PROJECT_ID = 'daemon-spike';
const SANDBOX_NAME = `macvibes-${PROJECT_ID}`;

const tempDirs: string[] = [];
let templateDir = '';
let server: Server<GatewaySocketData> | null = null;
let egress: EgressProxyHandle | null = null;
let tokens: ReturnType<typeof createVmTokenRegistry>;
let gateway: AgentGateway;
let handle: SandboxHandle | null = null;
let runner: DaemonAgentRunner;
/** Upload-Verzeichnis des Testprojekts auf dem Host (in der VM: /uploads, nur lesbar). */
let uploadsDir = '';

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Echtes PNG 64×64: linke Hälfte rot, rechte Hälfte blau. */
function rotBlauPng(): Buffer {
  const size = 64;
  const raw = Buffer.alloc(size * (1 + size * 3));
  for (let y = 0; y < size; y++) {
    const row = y * (1 + size * 3);
    for (let x = 0; x < size; x++) {
      raw[row + 1 + x * 3 + (x < size / 2 ? 0 : 2)] = 0xff;
    }
  }
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const out = Buffer.alloc(8 + data.length + 4);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Einseitiges PDF mit EINER Textzeile — mit korrekter Querverweistabelle. */
function textPdf(text: string): Buffer {
  const stream = `BT /F1 24 Tf 72 720 Td (${text}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) body += `${String(offset).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, 'latin1');
}

/** Legt eine Datei so ab, wie der UploadStore es tut: `<id>/<Name>`, nur lesbar. */
function legeUploadAb(id: string, name: string, bytes: Buffer): void {
  const dir = join(uploadsDir, id);
  mkdirSync(dir, { recursive: true, mode: 0o755 });
  writeFileSync(join(dir, name), bytes);
  chmodSync(join(dir, name), 0o444);
}

const textAus = (events: AgentEvent[]): string =>
  events
    .filter((e): e is Extract<AgentEvent, { type: 'text-delta' }> => e.type === 'text-delta')
    .map((e) => e.text)
    .join('');

async function collectTurn(
  events: AsyncIterable<AgentEvent>,
  maxMs = 180_000,
): Promise<AgentEvent[]> {
  const all: AgentEvent[] = [];
  const deadline = Date.now() + maxMs;
  const iterator = events[Symbol.asyncIterator]();
  for (;;) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      all.push({ type: 'error', message: 'Test: Timeout beim Event-Sammeln (Turn hängt)' });
      break;
    }
    const result = await Promise.race([
      iterator.next(),
      Bun.sleep(remaining).then(() => 'timeout' as const),
    ]);
    if (result === 'timeout') {
      all.push({ type: 'error', message: 'Test: Timeout beim Event-Sammeln (Turn hängt)' });
      break;
    }
    if (result.done) break;
    all.push(result.value);
  }
  return all;
}

beforeAll(async () => {
  if (!enabled) return;

  // Host-Seite: Gateway + Credential-Proxy auf EINEM Server (wie index.ts),
  // dazu der Egress-Proxy — ohne ihn hängt claudes Startup (chatproblems #9).
  // Ein Token pro Sandbox (F4/F12) — die Registry ersetzt das Shared Secret.
  tokens = createVmTokenRegistry();
  gateway = new AgentGateway({ tokens });
  const anthropicProxy = createAnthropicProxy({
    upstreamUrl: Bun.env.ANTHROPIC_UPSTREAM_URL ?? 'https://api.anthropic.com',
    verifyToken: (t) => tokens.lookup(t),
    oauthToken,
    apiKey,
  });
  server = Bun.serve({
    port: 0,
    hostname: '0.0.0.0',
    idleTimeout: 255,
    websocket: gateway.websocket,
    fetch: (request, srv) => {
      const url = new URL(request.url);
      if (url.pathname === AGENT_GATEWAY_PATH) {
        const response = gateway.handleUpgrade(request, srv);
        return response ?? undefined;
      }
      if (url.pathname.startsWith('/anthropic/')) {
        return anthropicProxy(request, url.pathname.slice('/anthropic'.length) + url.search);
      }
      return new Response('nicht hier', { status: 404 });
    },
  });
  egress = startEgressProxy({ port: 0, verifyToken: (t) => tokens.lookup(t) });

  // Projekt + Baseline (MIT Daemon-Zubehör: SDK, tini, monit).
  const home = await createTempDir('macvibes-home-');
  tempDirs.push(home);
  templateDir = `daemontest-${crypto.randomUUID().slice(0, 8)}`;
  const templates = await createTemplatesFixture(templateDir);
  tempDirs.push(templates);
  const bare = join(home, 'macvibes-apps.git');
  await ensureBareRepo(bare);
  await createProjectBranch(bare, `marco/${PROJECT_ID}`, join(templates, templateDir));
  await buildTemplateBaseline({ templatesDir: templates, templateDir, image: 'oven/bun:1.4.5' });

  const bundleDir = join(home, 'agent-daemon');
  await buildDaemonBundle(bundleDir);

  const serverPort = server.port;
  if (serverPort === undefined) throw new Error('Testserver ohne Port');
  const egressPort = egress.port;
  const provider = new MicrosandboxSandboxProvider({
    macvibesHome: home,
    bareRepoPath: bare,
    cpus: 2,
    memoryMib: 1024,
    agentDaemon: {
      bundleDir,
      revokeToken: (sandboxName) => tokens.revoke(sandboxName),
      envFor: (sandboxName) => {
        const vmToken = tokens.mint(sandboxName);
        return {
          // Wie in index.ts: der msb-Alias wird injiziert (M4) — dieser
          // Live-Test fährt echte msb-VMs, also der echte msb-Weg zum Host.
          ...buildVmAgentEnv({
            serverPort,
            proxyToken: vmToken,
            egressPort,
            hostAlias: MSB_HOST_ALIAS,
          }),
          MACVIBES_AGENT_GATEWAY_URL:
            `ws://${MSB_HOST_ALIAS}:${serverPort}${AGENT_GATEWAY_PATH}` +
            `?sandbox=${encodeURIComponent(sandboxName)}&token=${encodeURIComponent(vmToken)}`,
          MACVIBES_AGENT_CWD: GUEST_WORKDIR,
        };
      },
    },
    // Echtes Gateway: deckt den preview-status-Push-Pfad (ADR 0001) live ab.
    subscribePreviewStatus: (sandbox, listener) =>
      gateway.subscribe(sandbox, (notification) => {
        if (notification.kind === 'message' && notification.message.kind === 'preview-status') {
          listener(notification.message.status);
        }
      }),
    // Speicheranzeige: derselbe Push-Weg wie der Preview-Status, live geprüft.
    subscribeVmMemory: (sandbox, listener) =>
      gateway.subscribe(sandbox, (notification) => {
        if (notification.kind === 'message' && notification.message.kind === 'vm-memory') {
          listener(notification.message.memory);
        }
      }),
  });

  uploadsDir = uploadsDirFor(home, PROJECT_ID);
  handle = await provider.start({
    projectId: PROJECT_ID,
    branchName: `marco/${PROJECT_ID}`,
    workspaceDir: workspaceDirFor(home, PROJECT_ID),
    templateDir,
    devCommand: 'bun server.ts',
    previewPort: 5199,
  });

  runner = new DaemonAgentRunner({
    gateway,
    sandboxNameFor: () => SANDBOX_NAME,
    connectTimeoutMs: 120_000,
  });
}, 900_000);

afterAll(async () => {
  await handle?.stop();
  server?.stop(true);
  egress?.stop();
  if (templateDir.length > 0) {
    await removeSnapshot(baselineSnapshotName(templateDir));
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await removeDir(dir);
  }
});

describe.skipIf(!enabled)(
  'Agent-Daemon-Transport (Spike A+C, echte MicroVM, monit als PID 1)',
  () => {
    test(
      'Daemon wählt sich beim Gateway ein; monit bringt den Dev-Server hoch',
      async () => {
        // Der Daemon verbindet sich AUSGEHEND — das beweist zugleich, dass das
        // Bundle lädt und das Agent SDK im Snapshot auflösbar ist.
        await gateway.waitForConnection(SANDBOX_NAME, 120_000);
        expect(gateway.isConnected(SANDBOX_NAME)).toBe(true);

        // Dev-Server läuft unter monit (nicht mehr unterm Host-Watchdog).
        const url = `http://localhost:${handle!.previewHostPort}/`;
        const start = Date.now();
        let body = '';
        while (Date.now() - start < 120_000) {
          try {
            const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
            if (response.ok) {
              body = await response.text();
              break;
            }
          } catch {
            // bootet noch
          }
          await Bun.sleep(500);
        }
        expect(body).toBe('hallo-preview');

        // Der Status-Poller (monit-HTTP-API) meldet den Dev-Server als ready.
        const statusStart = Date.now();
        while (handle!.previewStatus() !== 'ready' && Date.now() - statusStart < 60_000) {
          await Bun.sleep(500);
        }
        expect(handle!.previewStatus()).toBe('ready');

        // Speicheranzeige: der Daemon meldet den VM-Speicher (memoryMib: 1024).
        const memoryStart = Date.now();
        while (handle!.vmMemory?.() == null && Date.now() - memoryStart < 30_000) {
          await Bun.sleep(500);
        }
        const memory = handle!.vmMemory?.() ?? null;
        expect(memory).not.toBeNull();
        expect(memory!.totalBytes).toBeGreaterThan(512 * 1024 * 1024);
        expect(memory!.totalBytes).toBeLessThanOrEqual(1024 * 1024 * 1024);
        expect(memory!.availableBytes).toBeLessThan(memory!.totalBytes);
      },
      { timeout: 300_000 },
    );

    test(
      'stirbt der Daemon, startet monit ihn neu und er verbindet sich wieder',
      async () => {
        await gateway.waitForConnection(SANDBOX_NAME, 120_000);

        const readPid = async (): Promise<string> =>
          (
            await execShell(
              SANDBOX_NAME,
              'cat /run/macvibes/agent-daemon.pid 2>/dev/null || echo leer',
            )
          ).trim();
        const pidVorher = await readPid();
        expect(pidVorher).not.toBe('leer');

        // Daemon beenden — per shutdown-Kommando über die stehende Verbindung.
        // Von außen geht es nicht: msb-exec-Sessions leben in eigenen
        // PID-Namespaces und können den PID-1-Baum nicht killen (Live-Befund;
        // deckt sich mit docs/archiv/chatproblems.md „PID-Files nutzlos").
        expect(gateway.send(SANDBOX_NAME, { kind: 'shutdown' })).toBe(true);

        // monit startet neu (2s-Zyklus) — der Restart ist oft SCHNELLER als die
        // beobachtbare Trennung (die neue Verbindung ersetzt die alte im
        // Gateway, bevor der Drop durchschlägt). Beweis ist daher der
        // PID-Wechsel im Pidfile, nicht ein sichtbarer Disconnect.
        const restartStart = Date.now();
        let pidNachher = pidVorher;
        while (Date.now() - restartStart < 90_000) {
          pidNachher = await readPid();
          if (pidNachher !== 'leer' && pidNachher !== pidVorher) break;
          await Bun.sleep(1000);
        }

        // Diagnose bei Fehlschlag: Logs aus der VM sind die einzige Wahrheit.
        if (pidNachher === pidVorher) {
          const dump = async (datei: string): Promise<void> => {
            const inhalt = await execShell(
              SANDBOX_NAME,
              `tail -40 ${datei} 2>/dev/null || echo "(fehlt: ${datei})"`,
            ).catch((e) => `Dump fehlgeschlagen: ${String(e)}`);
            console.log(`--- ${datei} ---\n${inhalt}`);
          };
          await dump('/var/log/macvibes-agent-daemon.log');
          await dump('/var/log/monit.log');
        }
        expect(pidNachher).not.toBe(pidVorher);

        // … und der neue Daemon hängt wieder am Gateway, ohne Host-Zutun.
        await gateway.waitForConnection(SANDBOX_NAME, 90_000);
        expect(gateway.isConnected(SANDBOX_NAME)).toBe(true);
      },
      { timeout: 200_000 },
    );

    test.skipIf(!hasCredentials)(
      'Turn über den Daemon streamt; Interrupt heilt sich; Folge-Turn behält den Kontext',
      async () => {
        await gateway.waitForConnection(SANDBOX_NAME, 120_000);

        // Turn 1: normaler Durchlauf bis turn-completed inkl. Session-ID.
        // Versuch 1 darf an einer halbtoten Verbindung scheitern (Daemon-
        // Neustart aus dem vorigen Test; msb-NAT verschluckt FIN) — Versuch 2
        // spiegelt exakt den Auto-Retry des chatService.
        const startTurn1 = () =>
          collectTurn(
            runner.startTurn({
              projectId: PROJECT_ID,
              prompt: 'Antworte ausschließlich mit dem Wort: bereit. Merke dir die Zahl 42.',
              workspaceDir: '/egal-host-pfad',
              resumeSessionId: null,
              model: 'claude-sonnet-5-5',
            }).events,
          );
        let turn1 = await startTurn1();
        if (turn1.at(-1)?.type !== 'turn-completed') {
          console.log('Turn 1, Versuch 1 (erwartbar nach Daemon-Neustart):', JSON.stringify(turn1));
          await gateway.waitForConnection(SANDBOX_NAME, 60_000);
          turn1 = await startTurn1();
        }
        const completed = turn1.at(-1);
        if (completed?.type !== 'turn-completed') {
          console.log('Turn 1 scheiterte — Events:', JSON.stringify(turn1, null, 2));
          const daemonLog = await execShell(
            SANDBOX_NAME,
            'tail -40 /var/log/macvibes-agent-daemon.log 2>/dev/null || echo kein-log',
          ).catch((e) => `Dump fehlgeschlagen: ${String(e)}`);
          console.log('--- agent-daemon.log ---\n' + daemonLog);
        }
        expect(completed?.type).toBe('turn-completed');
        const text = turn1
          .filter((e): e is Extract<AgentEvent, { type: 'text-delta' }> => e.type === 'text-delta')
          .map((e) => e.text)
          .join('');
        expect(text.toLowerCase()).toContain('bereit');

        // Ab hier den Host treu nachbilden: chatService persistiert die
        // Session-ID aus dem session-Event und reicht sie bei Folge-Turns
        // durch. `resumeSessionId: null` hiesse laut Vertrag (daemonSession)
        // „erzwungener Frischstart" (Heilung) — damit verlöre der Daemon den
        // Kontext GEWOLLT. Kontext-Erhalt gibt es nur mit Session-ID.
        const session1 =
          turn1.find((e): e is Extract<AgentEvent, { type: 'session' }> => e.type === 'session')
            ?.sessionId ?? null;
        expect(session1).not.toBeNull();

        // Turn 2: unterbrechen — das war der Deadlock aus docs/archiv/chatproblems.md #13.
        const handle2 = runner.startTurn({
          projectId: PROJECT_ID,
          prompt: 'Zähle langsam und ausführlich von 1 bis 100, jede Zahl einzeln erklärt.',
          workspaceDir: '/egal-host-pfad',
          resumeSessionId: session1,
          model: 'claude-sonnet-5-5',
        });
        const turn2Promise = collectTurn(handle2.events);
        // Auf das erste Lebenszeichen warten, dann abbrechen.
        await Bun.sleep(4000);
        handle2.abort();
        const turn2 = await turn2Promise;
        expect(turn2.at(-1)).toEqual({ type: 'turn-aborted' });

        // Turn 3: MUSS sofort funktionieren (kein Hänger, Session lebt weiter)
        // und den Kontext aus Turn 1/2 kennen (dieselbe SDK-Session). Wie der
        // Host: die zuletzt gemeldete Session-ID durchreichen (Turn 2 kann sie
        // aktualisiert haben).
        const session2 =
          turn2.find((e): e is Extract<AgentEvent, { type: 'session' }> => e.type === 'session')
            ?.sessionId ?? session1;
        const turn3 = await collectTurn(
          runner.startTurn({
            projectId: PROJECT_ID,
            prompt:
              'Welche Zahl solltest du dir vorhin merken? Antworte ausschließlich mit der Zahl.',
            workspaceDir: '/egal-host-pfad',
            resumeSessionId: session2,
            model: 'claude-sonnet-5-5',
          }).events,
        );
        expect(turn3.at(-1)?.type).toBe('turn-completed');
        const antwort = turn3
          .filter((e): e is Extract<AgentEvent, { type: 'text-delta' }> => e.type === 'text-delta')
          .map((e) => e.text)
          .join('');
        expect(antwort).toContain('42');
      },
      { timeout: 600_000 },
    );

    test(
      'Uploads: in der VM lesbar, nicht schreibbar — auch für Dateien, die NACH dem Start kommen',
      async () => {
        await gateway.waitForConnection(SANDBOX_NAME, 120_000);
        // Erst JETZT ablegen: so entstehen Uploads im Betrieb (VM läuft schon).
        legeUploadAb('a1', 'rot-blau.png', rotBlauPng());

        const lesen = await execShell(SANDBOX_NAME, `wc -c < ${UPLOADS_GUEST_DIR}/a1/rot-blau.png`);
        expect(Number(lesen.trim())).toBe(rotBlauPng().length);

        // Schreiben, Überschreiben und Löschen müssen ALLE scheitern.
        const schreiben = await execShell(
          SANDBOX_NAME,
          `(touch ${UPLOADS_GUEST_DIR}/neu 2>/dev/null && echo NEU-OK) ; ` +
            `(echo x > ${UPLOADS_GUEST_DIR}/a1/rot-blau.png 2>/dev/null && echo UEBERSCHRIEBEN) ; ` +
            `(rm -f ${UPLOADS_GUEST_DIR}/a1/rot-blau.png 2>/dev/null && test ! -e ${UPLOADS_GUEST_DIR}/a1/rot-blau.png && echo GELOESCHT) ; echo fertig`,
        );
        expect(schreiben).not.toContain('NEU-OK');
        expect(schreiben).not.toContain('UEBERSCHRIEBEN');
        expect(schreiben).not.toContain('GELOESCHT');
        expect(schreiben).toContain('fertig');

        // Die Baseline bringt pdftoppm mit (seitenweises PDF-Lesen im Read-Tool).
        const poppler = await execShell(SANDBOX_NAME, 'command -v pdftoppm || echo fehlt');
        expect(poppler).not.toContain('fehlt');
      },
      { timeout: 200_000 },
    );

    test.skipIf(!hasCredentials)(
      'Uploads: das Modell sieht ein angehängtes Bild direkt und liest ein PDF über den Pfad',
      async () => {
        await gateway.waitForConnection(SANDBOX_NAME, 120_000);
        // Eigene Ids: die Datei des vorigen Tests liegt schon nur-lesbar da.
        legeUploadAb('c3', 'rot-blau.png', rotBlauPng());
        legeUploadAb('b2', 'notiz.pdf', textPdf('Das Kennwort lautet Ananas7'));

        const bild = await collectTurn(
          runner.startTurn({
            projectId: PROJECT_ID,
            prompt:
              'Im angehängten Bild sind zwei Farbflächen. Antworte NUR mit den zwei Farben, ' +
              'links zuerst, auf Deutsch, ohne ein Tool zu benutzen.',
            workspaceDir: '/egal-host-pfad',
            resumeSessionId: null,
            model: 'claude-sonnet-5-5',
            attachments: [
              {
                relativePath: 'c3/rot-blau.png',
                name: 'rot-blau.png',
                kind: 'png',
                mediaType: 'image/png',
                sizeBytes: rotBlauPng().length,
                inline: true,
              },
            ],
          }).events,
        );
        expect(bild.at(-1)?.type).toBe('turn-completed');
        // Ohne Tool-Aufruf beantwortet — das Bild kam als Bildblock an.
        expect(bild.some((e) => e.type === 'tool-use')).toBe(false);
        expect(textAus(bild).toLowerCase()).toMatch(/rot[\s\S]*blau/);

        const session =
          bild.find((e): e is Extract<AgentEvent, { type: 'session' }> => e.type === 'session')
            ?.sessionId ?? null;
        const dokument = await collectTurn(
          runner.startTurn({
            projectId: PROJECT_ID,
            prompt: 'Welches Kennwort steht im angehängten PDF? Antworte nur mit dem Kennwort.',
            workspaceDir: '/egal-host-pfad',
            resumeSessionId: session,
            model: 'claude-sonnet-5-5',
            attachments: [
              {
                relativePath: 'b2/notiz.pdf',
                name: 'notiz.pdf',
                kind: 'pdf',
                mediaType: 'application/pdf',
                sizeBytes: 600,
                inline: false,
              },
            ],
          }).events,
        );
        expect(dokument.at(-1)?.type).toBe('turn-completed');
        // Das PDF steht nur als Pfad im Prompt — der Agent muss es selbst öffnen.
        expect(dokument.some((e) => e.type === 'tool-use')).toBe(true);
        expect(textAus(dokument)).toContain('Ananas7');
      },
      { timeout: 600_000 },
    );
  },
);
