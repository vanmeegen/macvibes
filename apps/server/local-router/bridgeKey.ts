/**
 * Master-Key der LiteLLM-Bridge.
 *
 * Ohne Key nimmt LiteLLM jeden Request an — auch Admin-Endpunkte — und erlaubt
 * per CORS jede Origin: jeder lokale Prozess und jede im Browser offene
 * Webseite könnte die Bridge (samt hinterlegter Anbieter-Keys) benutzen.
 * LiteLLM verweigert inzwischen den Start mit `master_key: null`.
 *
 * Ein zufälliger Key liegt deshalb in `<macvibesHome>/litellm.key` (nur für
 * den Besitzer lesbar). EINE Quelle für beide Seiten: `run.ts` reicht ihn der
 * Bridge als LITELLM_MASTER_KEY, der Server schickt ihn auf Routen zur Bridge
 * als `x-api-key` (die Bridge akzeptiert ihn dort).
 */
import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Env-Variable, aus der `litellm_config.yaml` den Key liest (`os.environ/…`). */
export const BRIDGE_KEY_ENV = 'LITELLM_MASTER_KEY';

export function bridgeKeyPfad(macvibesHome: string): string {
  return join(macvibesHome, 'litellm.key');
}

/**
 * Liefert den Bridge-Key; legt ihn beim ersten Aufruf an. Eine leere Datei
 * gilt als fehlend. Die Datei wird auf 600 gesetzt — auch eine schon
 * vorhandene, weil `writeFileSync` den Modus nur beim Anlegen anwendet
 * (unter Windows wirkt chmod nur aufs Schreibschutz-Bit; dort schützt das
 * Benutzerprofil).
 */
export function bridgeKeySicherstellen(macvibesHome: string): string {
  const pfad = bridgeKeyPfad(macvibesHome);
  if (existsSync(pfad)) {
    const vorhanden = readFileSync(pfad, 'utf8').trim();
    if (vorhanden !== '') return vorhanden;
  }
  mkdirSync(macvibesHome, { recursive: true });
  const key = `sk-macvibes-${randomBytes(24).toString('hex')}`;
  writeFileSync(pfad, `${key}\n`, { mode: 0o600 });
  chmodSync(pfad, 0o600);
  return key;
}

/** `master_key:` mit YAML-Null (`null`, `~`, leer), optional mit Zeilenkommentar. */
const MASTER_KEY_NULL = /^([ \t]*)master_key:[ \t]*(?:null|Null|NULL|~)?[ \t]*(?:#.*)?$/m;

/**
 * Alte Nutzer-Kopien von `litellm.yaml` (von `bun run setup` aus der früheren
 * Basis erzeugt) enthalten `master_key: null` — damit startet LiteLLM nicht
 * mehr, und ohne Key wäre die Bridge offen. Umgestellt wird genau diese eine
 * Zeile auf die Env-Variable; alles andere bleibt byte-genau. Ein eigener,
 * ausdrücklich gesetzter Key bleibt unangetastet.
 */
export function masterKeyNullMigriert(inhalt: string): { inhalt: string; geaendert: boolean } {
  if (!MASTER_KEY_NULL.test(inhalt)) return { inhalt, geaendert: false };
  return {
    inhalt: inhalt.replace(MASTER_KEY_NULL, `$1master_key: os.environ/${BRIDGE_KEY_ENV}`),
    geaendert: true,
  };
}

function ohneSchraegstrich(url: string): string {
  return url.replace(/\/+$/, '');
}

/**
 * Routen auf die Bridge-URL bekommen den Bridge-Key als apiKey (der
 * Credential-Proxy setzt ihn als `x-api-key`). `bun run setup` trägt dort nur
 * einen Platzhalter ein; Routen zu anderen Upstreams bleiben unverändert.
 * Der Key wird erst angefordert (und damit ggf. angelegt), wenn wirklich eine
 * Route zur Bridge führt — höchstens einmal.
 */
export function mitBridgeKey<T extends { upstreamUrl: string; apiKey?: string }>(
  routen: readonly T[],
  bridgeUrl: string,
  key: () => string,
): T[] {
  const bridge = ohneSchraegstrich(bridgeUrl);
  let geholt: string | undefined;
  return routen.map((route) => {
    if (ohneSchraegstrich(route.upstreamUrl) !== bridge) return route;
    geholt ??= key();
    return { ...route, apiKey: geholt };
  });
}
