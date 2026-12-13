import type { AgentEvent } from './events';
import type { AgentRunner, TurnHandle, TurnOptions } from './runner';

/**
 * Deterministischer Agent für Tests und E2E (MACVIBES_AGENT=fake):
 * antwortet mit "Echo: <prompt>" als Wort-Stream. Spezielle Prompts:
 * enthält "FEHLER" → error-Event; enthält "LANGSAM" → langer Turn (für Stop-Tests).
 */
export class FakeAgentRunner implements AgentRunner {
  constructor(private readonly delayMs: number = 5) {}

  startTurn(options: TurnOptions): TurnHandle {
    let aborted = false;
    const delayMs = this.delayMs;

    const events = (async function* (): AsyncGenerator<AgentEvent> {
      if (options.prompt.includes('FEHLER')) {
        yield { type: 'error', message: 'Simulierter API-Fehler (Fake-Agent)' };
        yield { type: 'turn-aborted' };
        return;
      }

      yield { type: 'tool-use', name: 'FakeTool', detail: `arbeitet in ${options.workspaceDir}` };

      // "SCHREIBE" → Datei im Workspace ändern (für Auto-Commit-Tests, R8).
      if (options.prompt.includes('SCHREIBE')) {
        const file = Bun.file(`${options.workspaceDir}/notizen.txt`);
        const existing = (await file.exists()) ? await file.text() : '';
        await Bun.write(file, `${existing}Notiz: ${options.prompt}\n`);
      }

      // Anhänge im Echo nennen — so prüfen Tests und E2E, dass sie ankommen.
      const names = (options.attachments ?? []).map((a) => a.name);
      const echo =
        names.length > 0
          ? `Echo: ${options.prompt} [Anhänge: ${names.join(', ')}]`
          : `Echo: ${options.prompt}`;
      for (const word of echo.split(' ')) {
        if (aborted) {
          yield { type: 'turn-aborted' };
          return;
        }
        await Bun.sleep(delayMs);
        yield { type: 'text-delta', text: `${word} ` };
      }

      const slowRounds = options.prompt.includes('LANGSAM') ? 400 : 0;
      for (let i = 0; i < slowRounds; i += 1) {
        if (aborted) {
          yield { type: 'turn-aborted' };
          return;
        }
        await Bun.sleep(delayMs);
      }

      yield { type: 'turn-completed', sessionId: 'fake-session' };
    })();

    return {
      events,
      abort: () => {
        aborted = true;
      },
    };
  }
}
