/**
 * VM-Env-Variable, über die der Host dem Daemon das Kontextfenster lokaler
 * Modelle mitteilt (config.agent.localContextTokens → agent/vmAgentEnv).
 */
export const LOCAL_CONTEXT_TOKENS_ENV = 'MACVIBES_LOCAL_CONTEXT_TOKENS';

/**
 * Umgebung für eine SDK-Query. Das Agent SDK kennt nur Claude-Modelle; für
 * alles andere nimmt es ein Fenster von 1 Mio. Token an und kompaktiert
 * deshalb nie rechtzeitig — der Modell-Server weist den Prompt vorher ab
 * (Live-Befund 2026-12-11, „Prompt is too long"). Für lokale Modelle setzt
 * diese Funktion CLAUDE_CODE_MAX_CONTEXT_TOKENS auf das echte Fenster; die
 * Auto-Compaction des SDK richtet sich dann danach.
 *
 * Rückgabe `undefined` heißt: nichts übersteuern, das SDK nimmt die
 * Prozess-Umgebung. Das gilt für Claude-Modelle (derselbe `claude`-Präfix,
 * nach dem der Credential-Proxy routet) und bei fehlender Angabe.
 */
export function sdkEnvFor(
  model: string,
  base: Record<string, string | undefined>,
): Record<string, string | undefined> | undefined {
  if (model.startsWith('claude')) return undefined;
  const roh = base[LOCAL_CONTEXT_TOKENS_ENV];
  if (roh === undefined || !/^[1-9]\d*$/.test(roh)) return undefined;
  return { ...base, CLAUDE_CODE_MAX_CONTEXT_TOKENS: roh };
}
