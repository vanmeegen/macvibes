export interface Migration {
  /** Dateiname wie in `drizzle/`, z. B. `0000_init.sql`. */
  name: string;
  sql: string;
}

// Dieselbe Buchführung wie `wrangler`/`cf d1 migrations apply` — so passen
// `cf d1 migrations list` und dieser Migrator zusammen.
const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS d1_migrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)`;

async function appliedNames(db: D1Database): Promise<Set<string>> {
  const { results } = await db.prepare('SELECT name FROM d1_migrations').all<{ name: string }>();
  return new Set(results.map((row) => row.name));
}

function statements(sql: string): Array<string> {
  return sql
    .split('--> statement-breakpoint')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

/**
 * Spielt alle noch nicht verbuchten Migrationen in Namensreihenfolge ein.
 * Jede Migration läuft samt Buchungseintrag als ein D1-Batch, also atomar:
 * scheitert sie, bleibt nichts davon zurück. Kommt ein paralleler Aufruf
 * (zweites Isolate) zuvor, scheitert unser Batch am UNIQUE-Namen bzw. am
 * schon vorhandenen Objekt — dann zählt, ob die Migration inzwischen
 * verbucht ist.
 */
export async function applyMigrations(db: D1Database, migrations: Array<Migration>): Promise<void> {
  await db.prepare(CREATE_TABLE).run();
  let applied = await appliedNames(db);

  for (const migration of migrations) {
    if (applied.has(migration.name)) {
      continue;
    }
    try {
      await db.batch([
        ...statements(migration.sql).map((statement) => db.prepare(statement)),
        db.prepare('INSERT INTO d1_migrations (name) VALUES (?)').bind(migration.name),
      ]);
    } catch (error) {
      applied = await appliedNames(db);
      if (!applied.has(migration.name)) {
        throw new Error(`Migration ${migration.name} fehlgeschlagen`, { cause: error });
      }
    }
  }
}
