import { afterEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { supportsPosixModes } from '@macvibes/shared/node';
import {
  BRIDGE_KEY_ENV,
  bridgeKeyPfad,
  bridgeKeySicherstellen,
  masterKeyNullMigriert,
  mitBridgeKey,
} from '../bridgeKey';

const angelegt: string[] = [];
function tempHome(): string {
  const dir = mkdtempSync(join(tmpdir(), 'macvibes-bridgekey-'));
  angelegt.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of angelegt.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('bridgeKeySicherstellen (Master-Key der LiteLLM-Bridge)', () => {
  test('legt beim ersten Aufruf einen zufälligen Key in <macvibesHome>/litellm.key an', () => {
    const home = tempHome();
    const key = bridgeKeySicherstellen(home);
    expect(key).toMatch(/^sk-macvibes-[0-9a-f]{48}$/);
    expect(bridgeKeyPfad(home)).toBe(join(home, 'litellm.key'));
    expect(Bun.file(bridgeKeyPfad(home)).size).toBeGreaterThan(0);
  });

  test('liefert danach immer denselben Key (Server und Bridge-Start teilen ihn)', () => {
    const home = tempHome();
    expect(bridgeKeySicherstellen(home)).toBe(bridgeKeySicherstellen(home));
  });

  test('zwei Installationen bekommen verschiedene Keys', () => {
    expect(bridgeKeySicherstellen(tempHome())).not.toBe(bridgeKeySicherstellen(tempHome()));
  });

  test('ein vorhandener Key wird übernommen (Whitespace getrimmt)', () => {
    const home = tempHome();
    writeFileSync(bridgeKeyPfad(home), 'sk-eigener-key\n');
    expect(bridgeKeySicherstellen(home)).toBe('sk-eigener-key');
  });

  test('eine leere Key-Datei gilt als fehlend und wird neu befüllt', () => {
    const home = tempHome();
    writeFileSync(bridgeKeyPfad(home), '  \n');
    expect(bridgeKeySicherstellen(home)).toMatch(/^sk-macvibes-/);
  });

  test('legt ein fehlendes macvibes-Home an', () => {
    const home = join(tempHome(), 'neu', 'macvibes');
    expect(bridgeKeySicherstellen(home)).toMatch(/^sk-macvibes-/);
  });

  test('die Key-Datei ist nur für den Besitzer lesbar (wo POSIX-Modi gelten)', () => {
    const home = tempHome();
    writeFileSync(bridgeKeyPfad(home), '', { mode: 0o644 });
    bridgeKeySicherstellen(home);
    if (supportsPosixModes(home)) {
      expect(statSync(bridgeKeyPfad(home)).mode & 0o777).toBe(0o600);
    }
  });

  test('die Env-Variable ist die, die litellm_config.yaml liest', () => {
    expect(BRIDGE_KEY_ENV).toBe('LITELLM_MASTER_KEY');
  });
});

describe('masterKeyNullMigriert (alte Nutzer-Kopien von litellm.yaml)', () => {
  const alt =
    'model_list:\n' +
    "  - model_name: '*'\n" +
    '    litellm_params:\n' +
    '      model: openai/x\n' +
    '\n' +
    'general_settings:\n' +
    "  # Lokal, kein Auth — macvibes' Proxy setzt zwar x-api-key, der Router ignoriert ihn.\n" +
    '  master_key: null\n';

  test('stellt genau die Zeile `master_key: null` auf die Env-Variable um', () => {
    const ergebnis = masterKeyNullMigriert(alt);
    expect(ergebnis.geaendert).toBe(true);
    expect(ergebnis.inhalt).toBe(
      alt.replace('  master_key: null\n', '  master_key: os.environ/LITELLM_MASTER_KEY\n'),
    );
  });

  test('erkennt auch `~`, Großschreibung und einen Zeilenkommentar', () => {
    for (const zeile of ['  master_key: ~', '  master_key: NULL', '  master_key: null # alt']) {
      const ergebnis = masterKeyNullMigriert(`general_settings:\n${zeile}\n`);
      expect(ergebnis.inhalt).toBe(
        'general_settings:\n  master_key: os.environ/LITELLM_MASTER_KEY\n',
      );
    }
  });

  test('lässt eine schon umgestellte oder schlüssellose Config byte-genau in Ruhe', () => {
    const neu = 'general_settings:\n  master_key: os.environ/LITELLM_MASTER_KEY\n';
    expect(masterKeyNullMigriert(neu)).toEqual({ inhalt: neu, geaendert: false });
    const ohne = 'model_list: []\n';
    expect(masterKeyNullMigriert(ohne)).toEqual({ inhalt: ohne, geaendert: false });
  });

  test('lässt einen eigenen, ausdrücklich gesetzten Key unangetastet', () => {
    const eigen = 'general_settings:\n  master_key: sk-vom-nutzer\n';
    expect(masterKeyNullMigriert(eigen)).toEqual({ inhalt: eigen, geaendert: false });
  });
});

describe('mitBridgeKey (Credential-Proxy → Bridge)', () => {
  const bridgeUrl = 'http://localhost:8787';

  test('Routen auf die Bridge-URL bekommen den Bridge-Key, andere bleiben unverändert', () => {
    const fremd = {
      prefix: 'glm-4.7',
      upstreamUrl: 'https://api.z.ai/api/anthropic',
      apiKey: 'z-key',
    };
    const routen = [
      { prefix: 'openrouter/qwen', upstreamUrl: bridgeUrl, apiKey: 'local' },
      { prefix: 'openai/gpt-4o', upstreamUrl: bridgeUrl, apiKey: 'local' },
      fremd,
    ];
    let aufrufe = 0;
    const ergebnis = mitBridgeKey(routen, bridgeUrl, () => {
      aufrufe += 1;
      return 'sk-bridge';
    });
    expect(ergebnis).toEqual([
      { prefix: 'openrouter/qwen', upstreamUrl: bridgeUrl, apiKey: 'sk-bridge' },
      { prefix: 'openai/gpt-4o', upstreamUrl: bridgeUrl, apiKey: 'sk-bridge' },
      fremd,
    ]);
    expect(aufrufe).toBe(1);
    expect(routen[0]?.apiKey).toBe('local');
  });

  test('ohne Route zur Bridge wird kein Key angefordert (keine Key-Datei für Nicht-Nutzer)', () => {
    let aufrufe = 0;
    const routen = [{ prefix: 'glm', upstreamUrl: 'https://api.z.ai/api/anthropic', apiKey: 'z' }];
    expect(mitBridgeKey(routen, bridgeUrl, () => `${++aufrufe}`)).toEqual(routen);
    expect(aufrufe).toBe(0);
  });

  test('ein abschließender Schrägstrich ändert nichts an der Zuordnung', () => {
    const key = (): string => 'k';
    const mitSchraegstrich: { prefix: string; upstreamUrl: string; apiKey?: string }[] = [
      { prefix: 'm', upstreamUrl: `${bridgeUrl}/` },
    ];
    const ohne: { prefix: string; upstreamUrl: string; apiKey?: string }[] = [
      { prefix: 'm', upstreamUrl: bridgeUrl },
    ];
    expect(mitBridgeKey(mitSchraegstrich, bridgeUrl, key)[0]?.apiKey).toBe('k');
    expect(mitBridgeKey(ohne, `${bridgeUrl}/`, key)[0]?.apiKey).toBe('k');
  });
});
