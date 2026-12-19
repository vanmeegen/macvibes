import { defineConfig, devices } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Isolierte E2E-Umgebung: eigener Server-Port, frisches MACVIBES_HOME
 * (Bare-Repo) und frische SQLite-DB pro Testlauf — der normale Dev-Server
 * und die echte Datenbank bleiben unberührt.
 */
const E2E_HOME = mkdtempSync(join(tmpdir(), 'macvibes-e2e-'));
/**
 * Bootstrap-Admin des E2E-Laufs. Seit H3 wird niemand mehr automatisch Admin —
 * der Name muss benannt werden, sonst kann globalSetup keinen Admin anlegen und
 * kein Test einen Nutzer freischalten.
 */
export const E2E_ADMIN_USERNAME = 'e2eadmin';
/** Passwort aller E2E-Nutzer — Admin (globalSetup) wie frisch registrierte (fixtures). */
export const E2E_PASSWORD = 'passwort123';

const E2E_API_PORT = 4600;
export const E2E_WEB_PORT = 5175;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: [['list']],
  globalSetup: './e2e/globalSetup.ts',
  use: {
    baseURL: `http://localhost:${E2E_WEB_PORT}`,
    testIdAttribute: 'data-testselector',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'bun run src/index.ts',
      cwd: '../server',
      url: `http://localhost:${E2E_API_PORT}/graphql?query=%7B__typename%7D`,
      reuseExistingServer: false,
      env: {
        PORT: String(E2E_API_PORT),
        HOST: '127.0.0.1',
        MACVIBES_HOME: E2E_HOME,
        DB_PATH: join(E2E_HOME, 'app.db'),
        // Eigener Egress- + Preview-Gateway-Port — sonst kollidiert der
        // E2E-Server mit einem parallel laufenden Dev-Server (EADDRINUSE).
        MACVIBES_EGRESS_PORT: String(E2E_API_PORT + 10),
        MACVIBES_PREVIEW_GATEWAY_PORT: String(E2E_API_PORT + 20),
        // Kurze Grace-Period, damit der R9-Lifecycle im E2E beobachtbar ist.
        MACVIBES_GRACE_MS: '1500',
        MACVIBES_IDLE_MS: '600000',
        // Deterministischer Agent statt echter Claude-API (R6-Tests).
        MACVIBES_AGENT: 'fake',
        MACVIBES_FAKE_DELAY_MS: '30',
        // Prozess-Provider: E2E testet die Plattform-Logik, nicht die VM.
        MACVIBES_SANDBOX: 'process',
        // Die Origin der Requests ist der Web-Port (der Vite-Proxy reicht den
        // Host unverändert durch) — der Server muss ihn kennen, sonst weist
        // der CSRF-Schutz jeden Request ab (F6).
        MACVIBES_WEB_PORT: String(E2E_WEB_PORT),
        // E2E registriert und meldet sich dutzendfach an — das Limit auf
        // login/register (F14) würde die Suite ausbremsen.
        MACVIBES_RATE_LIMIT_DISABLED: '1',
        // Der Server lädt apps/server/.env mit — ohne dieses Leeren erbte der
        // E2E-Lauf den echten Bootstrap-Admin-Namen, und der Erst-Nutzer der
        // Testinstanz würde nicht mehr Admin (F8).
        MACVIBES_ADMIN_USERNAME: E2E_ADMIN_USERNAME,
      },
    },
    {
      // --bypass-lock: Vite 8.4 verweigert sonst einen zweiten Dev-Server im
      // selben Projekt — E2E soll aber neben einem laufenden `bun run dev`
      // laufen (eigene Ports, s. o.).
      command: `bunx vp dev --port ${E2E_WEB_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${E2E_WEB_PORT}`,
      reuseExistingServer: false,
      env: {
        MACVIBES_API_PORT: String(E2E_API_PORT),
      },
    },
  ],
});
