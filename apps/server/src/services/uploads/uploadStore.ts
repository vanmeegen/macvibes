import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { and, asc, eq, inArray, isNull, lt, sql } from 'drizzle-orm';
import {
  INLINE_IMAGE_KINDS,
  formatBytes,
  type UploadKind,
  type UploadLimits,
} from '@macvibes/shared';
import type { TurnAttachment } from '../../agent/attachments';
import { DomainError } from '../../core/errors';
import { uploadsDirFor } from '../../core/workspaceService';
import type { Db } from '../../db/client';
import { chatAttachments, type ChatAttachmentRow, type UserRow } from '../../db/schema';
import { getProjectOwned } from '../projectsService';
import { checkUpload, sanitizeUploadName } from './uploadCheck';

/**
 * Annahme und Ablage hochgeladener Dateien.
 *
 * Ablauf einer Annahme — die Reihenfolge ist der Sicherheitskern:
 * 1. Bytes landen in der QUARANTÄNE (`<Home>/upload-quarantine`), die
 *    nirgends gemountet ist. Keine VM und kein Agent sieht sie dort.
 * 2. Prüfung (uploadCheck). Fällt sie durch, wird die Datei gelöscht und der
 *    Grund gemeldet — es bleibt nichts zurück.
 * 3. Erst dann: Verschieben nach `<Volume>/uploads/<id>/<Name>`, nur lesbar,
 *    und die Zeile in der DB. Das Verzeichnis ist read-only in die VM
 *    gemountet; was dort liegt, hat die Prüfung bestanden.
 *
 * Der Dateiname im Dateisystem ist der BEREINIGTE Name; die ID im Pfad macht
 * ihn eindeutig, ohne dass gleichnamige Dateien einander überschreiben.
 */

export interface UploadStoreDeps {
  db: Db;
  macvibesHome: string;
  limits: UploadLimits;
  /** Test-Naht für die Uhr. */
  now?: () => number;
}

export interface AcceptUploadInput {
  projectId: string;
  name: string;
  bytes: Uint8Array;
}

/** Nie gesendete Uploads werden nach dieser Zeit abgeräumt. */
const PENDING_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Deckel für Bilder, die das Modell direkt in der Nachricht sieht. Bewusst
 * knapp: ein Bildblock bleibt für JEDE Folgerunde im Gesprächsverlauf, und
 * der Credential-Proxy begrenzt einen Request auf 32 MB. Grössere Bilder
 * gehen als Pfad — das Read-Tool verkleinert sie beim Öffnen selbst.
 */
const INLINE_MAX_BYTES = 1_500_000;
const INLINE_MAX_TOTAL_BYTES = 4_000_000;
const INLINE_MAX_EDGE_PX = 8000;

const GONE = 'Mindestens ein Anhang ist nicht mehr verfügbar — bitte erneut hochladen.';

export class UploadStore {
  private readonly db: Db;
  private readonly macvibesHome: string;
  private readonly limits: UploadLimits;
  private readonly now: () => number;

  constructor(deps: UploadStoreDeps) {
    this.db = deps.db;
    this.macvibesHome = deps.macvibesHome;
    this.limits = deps.limits;
    this.now = deps.now ?? Date.now;
  }

  /** Upload-Verzeichnis des Projekts auf dem Host (für Runner ohne VM). */
  hostDir(projectId: string): string {
    return uploadsDirFor(this.macvibesHome, projectId);
  }

  /** Prüft eine Datei und gibt sie frei. Wirft einen DomainError mit dem Ablehnungsgrund. */
  async accept(user: UserRow, input: AcceptUploadInput): Promise<ChatAttachmentRow> {
    // ERST autorisieren, dann Seiteneffekte — hochladen darf nur, wer chatten darf.
    await getProjectOwned(this.db, user, input.projectId);
    this.collectGarbage(input.projectId);

    const waiting = await this.pending(user, input.projectId);
    if (waiting.length >= this.limits.maxFilesPerMessage) {
      throw new DomainError(
        `Eine Nachricht kann höchstens ${this.limits.maxFilesPerMessage} Anhänge tragen.`,
      );
    }
    if (input.bytes.length > this.limits.maxFileBytes) {
      throw new DomainError(
        `Die Datei ist zu groß (${formatBytes(input.bytes.length)}, erlaubt ${formatBytes(this.limits.maxFileBytes)}).`,
      );
    }
    const used = this.projectBytes(input.projectId);
    if (used + input.bytes.length > this.limits.maxProjectBytes) {
      throw new DomainError(
        `Der Speicherplatz für Uploads in diesem Projekt ist erschöpft ` +
          `(${formatBytes(used)} von ${formatBytes(this.limits.maxProjectBytes)} belegt).`,
      );
    }

    const id = crypto.randomUUID();
    const quarantineDir = join(this.macvibesHome, 'upload-quarantine');
    mkdirSync(quarantineDir, { recursive: true, mode: 0o700 });
    const quarantined = join(quarantineDir, id);
    writeFileSync(quarantined, input.bytes, { mode: 0o600 });
    try {
      const name = sanitizeUploadName(input.name);
      const result = checkUpload({ name, bytes: input.bytes, limits: this.limits });
      if (!result.ok) throw new DomainError(result.reason);

      const targetDir = join(uploadsDirFor(this.macvibesHome, input.projectId), id);
      mkdirSync(targetDir, { recursive: true, mode: 0o755 });
      const target = join(targetDir, name);
      try {
        renameSync(quarantined, target);
        // Lesbar für die VM (anderer Nutzer im Gast), schreibbar für niemanden.
        chmodSync(target, 0o444);
        const inserted = await this.db
          .insert(chatAttachments)
          .values({
            id,
            projectId: input.projectId,
            uploaderId: user.id,
            name,
            kind: result.kind,
            mediaType: result.mediaType,
            sizeBytes: input.bytes.length,
            sha256: createHash('sha256').update(input.bytes).digest('hex'),
            width: result.width ?? null,
            height: result.height ?? null,
            createdAt: new Date(this.now()),
          })
          .returning();
        const row = inserted[0];
        if (!row) throw new Error('Upload-Insert lieferte keine Zeile zurück');
        return row;
      } catch (error) {
        // Freigabe halb geschehen (Datei verschoben, Zeile fehlt): zurücknehmen,
        // sonst läge eine Datei ohne Eintrag im gemounteten Verzeichnis.
        rmSync(targetDir, { recursive: true, force: true });
        throw error;
      }
    } finally {
      rmSync(quarantined, { force: true });
    }
  }

  /** Entfernt einen noch nicht gesendeten Anhang (das „x" am Chip). */
  async remove(user: UserRow, attachmentId: string): Promise<void> {
    const rows = await this.db
      .select()
      .from(chatAttachments)
      .where(and(eq(chatAttachments.id, attachmentId), eq(chatAttachments.uploaderId, user.id)))
      .limit(1);
    const row = rows[0];
    if (!row) throw new DomainError('Anhang nicht gefunden.');
    if (row.turnId !== null) throw new DomainError('Der Anhang wurde bereits gesendet.');
    this.deleteRows([row]);
  }

  /** Hochgeladen, aber noch nicht gesendet — die Chips im Eingabefeld. */
  async pending(user: UserRow, projectId: string): Promise<ChatAttachmentRow[]> {
    return this.db
      .select()
      .from(chatAttachments)
      .where(
        and(
          eq(chatAttachments.projectId, projectId),
          eq(chatAttachments.uploaderId, user.id),
          isNull(chatAttachments.turnId),
        ),
      )
      .orderBy(asc(chatAttachments.createdAt), sql`rowid`);
  }

  /**
   * Bindet Anhänge an den Turn einer Nutzernachricht — alle oder keinen.
   * Gebunden wird nur, was dem Nutzer gehört, zu DIESEM Projekt gehört und
   * noch frei ist; alles andere bricht ab, ohne etwas zu verändern.
   */
  async claim(
    user: UserRow,
    projectId: string,
    ids: readonly string[],
    turnId: string,
  ): Promise<void> {
    if (ids.length === 0) return;
    if (ids.length > this.limits.maxFilesPerMessage) {
      throw new DomainError(
        `Eine Nachricht kann höchstens ${this.limits.maxFilesPerMessage} Anhänge tragen.`,
      );
    }
    if (new Set(ids).size !== ids.length) throw new DomainError(GONE);
    this.db.transaction((tx) => {
      ids.forEach((id, position) => {
        const changed = tx
          .update(chatAttachments)
          .set({ turnId, position })
          .where(
            and(
              eq(chatAttachments.id, id),
              eq(chatAttachments.projectId, projectId),
              eq(chatAttachments.uploaderId, user.id),
              isNull(chatAttachments.turnId),
            ),
          )
          .returning({ id: chatAttachments.id })
          .all();
        // Wurf in der Transaktion = Rollback: es bleibt nichts halb gebunden.
        if (changed.length !== 1) throw new DomainError(GONE);
      });
    });
  }

  /** Nimmt die Bindung zurück — wenn die Nachricht selbst nicht zustande kam. */
  async unclaim(turnId: string): Promise<void> {
    await this.db
      .update(chatAttachments)
      .set({ turnId: null, position: 0 })
      .where(eq(chatAttachments.turnId, turnId));
  }

  async forTurn(turnId: string): Promise<ChatAttachmentRow[]> {
    return this.db
      .select()
      .from(chatAttachments)
      .where(eq(chatAttachments.turnId, turnId))
      .orderBy(asc(chatAttachments.position));
  }

  /** Die Anhänge eines Turns in der Form, die der Agent-Transport trägt. */
  async turnAttachments(turnId: string): Promise<TurnAttachment[]> {
    let inlineBytes = 0;
    return (await this.forTurn(turnId)).map((row) => {
      const fits =
        INLINE_IMAGE_KINDS.includes(row.kind as UploadKind) &&
        row.sizeBytes <= INLINE_MAX_BYTES &&
        inlineBytes + row.sizeBytes <= INLINE_MAX_TOTAL_BYTES &&
        (row.width ?? 0) <= INLINE_MAX_EDGE_PX &&
        (row.height ?? 0) <= INLINE_MAX_EDGE_PX;
      if (fits) inlineBytes += row.sizeBytes;
      return {
        relativePath: `${row.id}/${row.name}`,
        name: row.name,
        kind: row.kind,
        mediaType: row.mediaType,
        sizeBytes: row.sizeBytes,
        inline: fits,
      };
    });
  }

  private projectBytes(projectId: string): number {
    const rows = this.db
      .select({ total: sql<number>`coalesce(sum(${chatAttachments.sizeBytes}), 0)` })
      .from(chatAttachments)
      .where(eq(chatAttachments.projectId, projectId))
      .all();
    return rows[0]?.total ?? 0;
  }

  /** Räumt nie gesendete Uploads des Projekts ab, die älter als ein Tag sind. */
  private collectGarbage(projectId: string): void {
    const stale = this.db
      .select()
      .from(chatAttachments)
      .where(
        and(
          eq(chatAttachments.projectId, projectId),
          isNull(chatAttachments.turnId),
          lt(chatAttachments.createdAt, new Date(this.now() - PENDING_TTL_MS)),
        ),
      )
      .all();
    if (stale.length > 0) this.deleteRows(stale);
  }

  private deleteRows(rows: ChatAttachmentRow[]): void {
    this.db
      .delete(chatAttachments)
      .where(
        inArray(
          chatAttachments.id,
          rows.map((row) => row.id),
        ),
      )
      .run();
    for (const row of rows) {
      // Die Zeile ist weg — bleibt die Datei liegen (EPERM o. Ä.), ist sie
      // verwaist, aber nie wieder referenziert; melden statt scheitern.
      try {
        rmSync(join(uploadsDirFor(this.macvibesHome, row.projectId), row.id), {
          recursive: true,
          force: true,
        });
      } catch (error) {
        console.error(`Upload ${row.id} liess sich nicht löschen:`, error);
      }
    }
  }
}
