import { makeAutoObservable, runInAction } from 'mobx';

export interface Score {
  id: number;
  player: string;
  points: number;
  createdAt: string;
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

// Gleiche Origin wie der Worker. Liegt das Frontend woanders (z. B. GitHub
// Pages), hier die volle URL des Workers eintragen.
const GRAPHQL_URL = '/graphql';

async function graphqlRequest<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const response = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) {
    throw new Error(`GraphQL-Anfrage fehlgeschlagen: HTTP ${response.status}`);
  }
  const payload = (await response.json()) as GraphQLResponse<T>;
  if (payload.errors && payload.errors.length > 0) {
    throw new Error(payload.errors.map((e) => e.message).join('; '));
  }
  if (!payload.data) {
    throw new Error('GraphQL-Antwort enthält keine Daten.');
  }
  return payload.data;
}

const SCORE_FIELDS = 'id player points createdAt';

/**
 * Presentation-Model für die Highscore-Liste: lädt die besten Einträge,
 * trägt neue ein und hält Eingabe-, Lade- und Fehlerzustand. Die
 * Komponenten sind reine `observer` ohne eigene Logik.
 */
export class ScoresStore {
  scores: Score[] = [];
  player = '';
  points = '';
  loading = false;
  error: string | null = null;

  constructor() {
    makeAutoObservable(this);
  }

  setPlayer(value: string): void {
    this.player = value;
  }

  setPoints(value: string): void {
    this.points = value;
  }

  get parsedPoints(): number | null {
    const value = Number(this.points);
    return this.points.trim() !== '' && Number.isInteger(value) && value >= 0 ? value : null;
  }

  get canSubmit(): boolean {
    return this.player.trim().length > 0 && this.parsedPoints !== null && !this.loading;
  }

  async load(): Promise<void> {
    await this.run('Highscores konnten nicht geladen werden', async () => {
      const data = await graphqlRequest<{ topScores: Score[] }>(
        `query { topScores(limit: 10) { ${SCORE_FIELDS} } }`,
      );
      runInAction(() => {
        this.scores = data.topScores;
      });
    });
  }

  async submit(): Promise<void> {
    const points = this.parsedPoints;
    if (!this.canSubmit || points === null) {
      return;
    }
    await this.run('Eintrag konnte nicht gespeichert werden', async () => {
      await graphqlRequest<{ submitScore: Score }>(
        `mutation ($player: String!, $points: Int!) {
          submitScore(player: $player, points: $points) { ${SCORE_FIELDS} }
        }`,
        { player: this.player.trim(), points },
      );
      runInAction(() => {
        this.points = '';
      });
    });
    await this.load();
  }

  private async run(context: string, action: () => Promise<void>): Promise<void> {
    this.loading = true;
    this.error = null;
    try {
      await action();
    } catch (err) {
      // Fehler niemals verschlucken: loggen und sichtbar im UI melden.
      console.error(`${context}:`, err);
      runInAction(() => {
        this.error = err instanceof Error ? err.message : String(err);
      });
    } finally {
      runInAction(() => {
        this.loading = false;
      });
    }
  }
}
