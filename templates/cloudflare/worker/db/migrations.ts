import type { Migration } from './migrate';

// Vite bündelt alle von drizzle-kit erzeugten SQL-Dateien in den Worker —
// so braucht weder `bun run dev` noch `cf deploy` einen Migrationsschritt.
const files = import.meta.glob<string>('../../drizzle/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export const migrations: Array<Migration> = Object.entries(files)
  .map(([path, sql]) => ({ name: path.slice(path.lastIndexOf('/') + 1), sql }))
  .sort((a, b) => a.name.localeCompare(b.name));
