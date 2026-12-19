import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vite-plus/test';

interface GraphQLResult<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

async function graphql<T>(query: string, variables?: Record<string, string | number>) {
  const response = await exports.default.fetch('https://app.test/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  expect(response.status).toBe(200);
  return response.json<GraphQLResult<T>>();
}

const SUBMIT = `mutation ($player: String!, $points: Int!) {
  submitScore(player: $player, points: $points) { player points }
}`;

describe('Highscore-API', () => {
  it('legt beim ersten Request das Schema an und speichert einen Eintrag', async () => {
    const result = await graphql<{ submitScore: { player: string; points: number } }>(SUBMIT, {
      player: '  Anna ',
      points: 1200,
    });
    expect(result.errors).toBeUndefined();
    expect(result.data?.submitScore).toEqual({ player: 'Anna', points: 1200 });

    const applied = await env.DB.prepare('SELECT name FROM d1_migrations').all<{ name: string }>();
    expect(applied.results.map((row) => row.name)).toContain('0000_init.sql');
  });

  it('liefert die besten Einträge absteigend', async () => {
    await graphql(SUBMIT, { player: 'Ben', points: 900 });
    await graphql(SUBMIT, { player: 'Cleo', points: 1500 });

    const result = await graphql<{ topScores: Array<{ player: string; points: number }> }>(
      'query { topScores(limit: 10) { player points } }',
    );
    const points = result.data?.topScores.map((score) => score.points) ?? [];
    expect(points).toEqual([...points].sort((a, b) => b - a));
    expect(result.data?.topScores[0]?.player).toBe('Cleo');
  });

  it('lehnt leere Namen und negative Punkte ab', async () => {
    const emptyName = await graphql(SUBMIT, { player: '   ', points: 5 });
    expect(emptyName.errors?.[0]?.message).toContain('Name');

    const negative = await graphql(SUBMIT, { player: 'Dora', points: -1 });
    expect(negative.errors?.[0]?.message).toContain('Punktzahl');
  });
});
