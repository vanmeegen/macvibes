import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Beispiel-Domäne: geteilte Highscores. Nach Änderungen hier
// `bun run db:generate` ausführen, dann `bun run dev` neu starten.
export const scores = sqliteTable(
  'scores',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    player: text('player').notNull(),
    points: integer('points').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('scores_points_idx').on(table.points)],
);

export type Score = typeof scores.$inferSelect;
