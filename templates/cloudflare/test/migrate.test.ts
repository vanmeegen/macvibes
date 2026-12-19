import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vite-plus/test';
import { applyMigrations } from '../worker/db/migrate';
import type { Migration } from '../worker/db/migrate';

const migrations: Array<Migration> = [
  { name: '0000_a.sql', sql: 'CREATE TABLE a (id INTEGER);' },
  {
    name: '0001_b.sql',
    sql: 'CREATE TABLE b (id INTEGER);\n--> statement-breakpoint\nCREATE INDEX b_id ON b (id);',
  },
];

describe('applyMigrations', () => {
  it('spielt jede Migration genau einmal ein, auch bei wiederholtem Aufruf', async () => {
    await applyMigrations(env.DB, migrations);
    await applyMigrations(env.DB, migrations);

    const applied = await env.DB.prepare('SELECT name FROM d1_migrations ORDER BY id').all<{
      name: string;
    }>();
    expect(applied.results.map((row) => row.name)).toEqual(['0000_a.sql', '0001_b.sql']);
  });

  it('übersteht parallele Aufrufe (zwei Isolates beim Kaltstart)', async () => {
    await Promise.all([applyMigrations(env.DB, migrations), applyMigrations(env.DB, migrations)]);
    const tables = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('a', 'b')",
    ).all();
    expect(tables.results).toHaveLength(2);
  });

  it('rollt eine fehlerhafte Migration vollständig zurück', async () => {
    const broken: Array<Migration> = [
      {
        name: '0000_c.sql',
        sql: 'CREATE TABLE c (id INTEGER);\n--> statement-breakpoint\nKAPUTT;',
      },
    ];
    await expect(applyMigrations(env.DB, broken)).rejects.toThrow();

    const table = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'c'",
    ).all();
    expect(table.results).toHaveLength(0);
  });
});
