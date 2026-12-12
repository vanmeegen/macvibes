/**
 * Verifikation beim Start: passt das dem Agent SDK gemeldete Kontextfenster
 * (config.agent.localContextTokens) zum Limit des lokalen Modell-Servers?
 *
 * Die Quelle ist `GET /v1/models` — der OpenAI-kompatible Standard-Endpunkt.
 * Das Limit selbst ist dort keine Pflichtangabe; oMLX und vLLM nennen es als
 * `max_model_len`, OpenRouter als `context_length`. Fehlt es, bleibt das
 * Ergebnis „unbekannt" statt geraten.
 */
export interface ContextCheckResult {
  level: 'ok' | 'error' | 'unknown';
  message: string;
}

export interface LocalContextCheckOptions {
  upstreamUrl: string;
  apiKey: string;
  configuredTokens: number;
  /** Nicht-Claude-Modelle des Katalogs. */
  modelIds: readonly string[];
  fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
}

/** Feldnamen, unter denen Server ihr Kontextlimit nennen. */
const LIMIT_FELDER = ['max_model_len', 'context_length', 'context_window'] as const;

function limitVon(eintrag: Record<string, unknown>): number | null {
  for (const feld of LIMIT_FELDER) {
    const wert = eintrag[feld];
    if (typeof wert === 'number' && Number.isInteger(wert) && wert > 0) return wert;
  }
  return null;
}

export function bewerteKontextfenster(
  configuredTokens: number,
  body: unknown,
  modelIds: readonly string[],
): ContextCheckResult[] {
  if (typeof body !== 'object' || body === null) return [];
  const data = (body as Record<string, unknown>)['data'];
  if (!Array.isArray(data)) return [];
  const ergebnisse: ContextCheckResult[] = [];
  for (const roh of data) {
    if (typeof roh !== 'object' || roh === null) continue;
    const eintrag = roh as Record<string, unknown>;
    const id = eintrag['id'];
    if (typeof id !== 'string' || !modelIds.includes(id)) continue;
    const limit = limitVon(eintrag);
    if (limit === null) {
      ergebnisse.push({
        level: 'unknown',
        message: `Kontextfenster ${id}: der Modell-Server nennt kein Limit — nicht prüfbar.`,
      });
    } else if (configuredTokens > limit) {
      ergebnisse.push({
        level: 'error',
        message:
          `${id}: dem Agent SDK werden ${configuredTokens} Token Kontext gemeldet, ` +
          `der Modell-Server erlaubt aber nur ${limit}.`,
      });
    } else {
      ergebnisse.push({
        level: 'ok',
        message: `Kontextfenster ${id}: ${configuredTokens} Token gemeldet, Modell-Server erlaubt ${limit} — passt.`,
      });
    }
  }
  return ergebnisse;
}

export async function pruefeLokalesKontextfenster(
  options: LocalContextCheckOptions,
): Promise<ContextCheckResult[]> {
  const fetchFn = options.fetchFn ?? fetch;
  const url = `${options.upstreamUrl}/v1/models`;
  try {
    const response = await fetchFn(url, {
      headers: { 'x-api-key': options.apiKey, authorization: `Bearer ${options.apiKey}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return [
        {
          level: 'unknown',
          message: `Kontextfenster nicht prüfbar: ${url} antwortet mit HTTP ${response.status}.`,
        },
      ];
    }
    return bewerteKontextfenster(options.configuredTokens, await response.json(), options.modelIds);
  } catch (error) {
    // Die Prüfung ist eine Hilfe, keine Startvoraussetzung: melden, nicht werfen.
    return [
      { level: 'unknown', message: `Kontextfenster nicht prüfbar (${url}): ${String(error)}` },
    ];
  }
}

/**
 * Fehlertext für den Startabbruch — oder null, wenn nichts dagegen spricht.
 * Nur ein vom Modell-Server GEMELDETES, zu kleines Limit ist ein Fehler;
 * „nicht prüfbar" bleibt eine Warnung im Log.
 */
export function kontextfensterStartfehler(
  ergebnisse: readonly ContextCheckResult[],
): string | null {
  const fehler = ergebnisse.filter((e) => e.level === 'error');
  if (fehler.length === 0) return null;
  return [
    'Start abgebrochen: Das Kontextfenster passt nicht zum lokalen Modell-Server.',
    ...fehler.map((e) => `  - ${e.message}`),
    'Lange Unterhaltungen würden mit „Prompt is too long" scheitern, bevor das SDK kompaktiert.',
    'Abhilfe (eins von beidem):',
    '  1. MACVIBES_LOCAL_CONTEXT_TOKENS in apps/server/.env auf höchstens das Limit des Servers setzen, oder',
    '  2. das Limit des Servers anheben (oMLX: max_context_window in ~/.omlx/model_settings.json,',
    '     dann `brew services restart omlx`).',
  ].join('\n');
}
