import { describe, expect, test } from 'bun:test';
import { LOCAL_CONTEXT_TOKENS_ENV, sdkEnvFor } from '../sdkEnv';

/**
 * Live-Befund 2026-12-11: Das Agent SDK kennt lokale Modelle nicht und nimmt
 * für sie ein Kontextfenster von 1 Mio. Token an. Seine Auto-Compaction greift
 * deshalb nie, bevor der Modell-Server (oMLX, damals 131 072 Token) den Prompt
 * mit „Prompt is too long" abweist — der Turn blieb stecken. Abhilfe ist
 * CLAUDE_CODE_MAX_CONTEXT_TOKENS, aber NUR für lokale Modelle: die Claude-
 * Modelle kennt das SDK selbst, dort darf nichts übersteuert werden.
 */
describe('sdkEnvFor — Kontextfenster lokaler Modelle fürs Agent SDK', () => {
  const basis = { PATH: '/usr/bin', [LOCAL_CONTEXT_TOKENS_ENV]: '240000' };

  test('ein lokales Modell bekommt sein Kontextfenster als CLAUDE_CODE_MAX_CONTEXT_TOKENS', () => {
    const env = sdkEnvFor('Qwen4-35B-A3B-4bit', basis);
    expect(env?.['CLAUDE_CODE_MAX_CONTEXT_TOKENS']).toBe('240000');
    // options.env ERSETZT die Prozess-Umgebung des SDK — der Rest muss mit.
    expect(env?.['PATH']).toBe('/usr/bin');
  });

  test('Claude-Modelle bleiben unangetastet (undefined = SDK nimmt die Prozess-Umgebung)', () => {
    expect(sdkEnvFor('claude-sonnet-5-5', basis)).toBeUndefined();
    expect(sdkEnvFor('claude-fable-5-2', basis)).toBeUndefined();
  });

  test('ohne oder mit unbrauchbarer Angabe wird nichts übersteuert', () => {
    expect(sdkEnvFor('Qwen4-35B-A3B-4bit', { PATH: '/usr/bin' })).toBeUndefined();
    for (const wert of ['', '0', '-5', 'viel', '1.5']) {
      expect(sdkEnvFor('Qwen4-35B-A3B-4bit', { [LOCAL_CONTEXT_TOKENS_ENV]: wert })).toBeUndefined();
    }
  });
});
