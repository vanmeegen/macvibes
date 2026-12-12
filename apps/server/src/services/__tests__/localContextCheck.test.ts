import { describe, expect, test } from 'bun:test';
import { bewerteKontextfenster, pruefeLokalesKontextfenster } from '../localContextCheck';

/**
 * Das gemeldete Kontextfenster (MACVIBES_LOCAL_CONTEXT_TOKENS) und das Limit
 * des Modell-Servers sind zwei getrennte Einstellungen. Driften sie
 * auseinander, kompaktiert das SDK zu spät und der Server weist den Prompt ab
 * (Live-Befund 2026-12-11). oMLX nennt sein Limit unter `GET /v1/models` als
 * `max_model_len` (vLLM-Konvention) — der Start prüft dagegen.
 */
describe('bewerteKontextfenster', () => {
  const liste = {
    object: 'list',
    data: [
      { id: 'Qwen4-35B-A3B-4bit', max_model_len: 262144 },
      { id: 'Qwen3.8-27B-oQ6e-mtp', max_model_len: 131072 },
      { id: 'ohne-angabe' },
    ],
  };

  test('passt: gemeldetes Fenster liegt unter dem Limit des Servers', () => {
    const [ergebnis] = bewerteKontextfenster(256000, liste, ['Qwen4-35B-A3B-4bit']);
    expect(ergebnis?.level).toBe('ok');
    expect(ergebnis?.message).toContain('262144');
  });

  test('warnt, wenn das gemeldete Fenster das Limit des Servers übersteigt', () => {
    const [ergebnis] = bewerteKontextfenster(256000, liste, ['Qwen3.8-27B-oQ6e-mtp']);
    expect(ergebnis?.level).toBe('warn');
    expect(ergebnis?.message).toContain('MACVIBES_LOCAL_CONTEXT_TOKENS');
    expect(ergebnis?.message).toContain('131072');
  });

  test('Modelle, die der Server nicht führt, werden übergangen (andere Route)', () => {
    expect(bewerteKontextfenster(256000, liste, ['gpt-irgendwas'])).toEqual([]);
  });

  test('führt der Server das Modell ohne Limit-Angabe, ist das Ergebnis „unbekannt"', () => {
    const [ergebnis] = bewerteKontextfenster(256000, liste, ['ohne-angabe']);
    expect(ergebnis?.level).toBe('unknown');
  });

  test('versteht auch `context_length` (OpenRouter-Konvention) und übersteht Unsinn', () => {
    const [ergebnis] = bewerteKontextfenster(
      256000,
      { data: [{ id: 'm', context_length: 400000 }] },
      ['m'],
    );
    expect(ergebnis?.level).toBe('ok');
    expect(bewerteKontextfenster(256000, 'kaputt', ['m'])).toEqual([]);
    expect(bewerteKontextfenster(256000, { data: [null, 7, { id: 5 }] }, ['m'])).toEqual([]);
  });
});

describe('pruefeLokalesKontextfenster', () => {
  test('fragt GET /v1/models mit dem lokalen API-Key ab', async () => {
    const gesehen: { url: string; key: string | null }[] = [];
    const ergebnisse = await pruefeLokalesKontextfenster({
      upstreamUrl: 'http://modell.test:8000',
      apiKey: 'local',
      configuredTokens: 256000,
      modelIds: ['Qwen4-35B-A3B-4bit'],
      fetchFn: async (url, init) => {
        gesehen.push({ url: String(url), key: new Headers(init?.headers).get('x-api-key') });
        return Response.json({ data: [{ id: 'Qwen4-35B-A3B-4bit', max_model_len: 131072 }] });
      },
    });
    expect(gesehen).toEqual([{ url: 'http://modell.test:8000/v1/models', key: 'local' }]);
    expect(ergebnisse.map((e) => e.level)).toEqual(['warn']);
  });

  test('ein nicht erreichbarer oder ablehnender Server ergibt „unbekannt", keinen Absturz', async () => {
    const abgelehnt = await pruefeLokalesKontextfenster({
      upstreamUrl: 'http://modell.test:8000',
      apiKey: 'local',
      configuredTokens: 256000,
      modelIds: ['m'],
      fetchFn: async () => new Response('nein', { status: 401 }),
    });
    expect(abgelehnt.map((e) => e.level)).toEqual(['unknown']);
    expect(abgelehnt[0]?.message).toContain('401');

    const weg = await pruefeLokalesKontextfenster({
      upstreamUrl: 'http://modell.test:8000',
      apiKey: 'local',
      configuredTokens: 256000,
      modelIds: ['m'],
      fetchFn: async () => {
        throw new Error('ECONNREFUSED');
      },
    });
    expect(weg.map((e) => e.level)).toEqual(['unknown']);
    expect(weg[0]?.message).toContain('ECONNREFUSED');
  });
});
