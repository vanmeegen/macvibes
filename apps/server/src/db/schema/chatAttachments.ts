import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { projects } from './projects';
import { users } from './users';

/**
 * Hochgeladene Dateien eines Projekts. Eine Zeile entsteht erst, NACHDEM die
 * Datei die Prüfung bestanden hat und aus der Quarantäne ins Upload-Verzeichnis
 * verschoben wurde (services/uploads) — was hier steht, ist freigegeben.
 *
 * `turnId` ist leer, solange die Datei nur im Eingabefeld hängt; mit dem
 * Senden wird sie an den Turn der Nutzernachricht gebunden. Über die turnId
 * findet auch ein Wiederholungsversuch oder ein nach Neustart wieder
 * aufgenommener Turn seine Anhänge.
 */
export const chatAttachments = sqliteTable(
  'chat_attachments',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    uploaderId: text('uploader_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    turnId: text('turn_id'),
    /** Reihenfolge innerhalb der Nachricht (wie im Eingabefeld). */
    position: integer('position').notNull().default(0),
    /** Bereinigter Dateiname — zugleich der Name im Upload-Verzeichnis. */
    name: text('name').notNull(),
    kind: text('kind').notNull(),
    mediaType: text('media_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    sha256: text('sha256').notNull(),
    /** Nur bei Rasterbildern. */
    width: integer('width'),
    height: integer('height'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    projectIdx: index('chat_attachments_project_idx').on(table.projectId, table.createdAt),
    turnIdx: index('chat_attachments_turn_idx').on(table.turnId),
  }),
);

export type ChatAttachmentRow = typeof chatAttachments.$inferSelect;
