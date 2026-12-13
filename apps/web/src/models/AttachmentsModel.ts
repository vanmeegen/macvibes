import {
  DEFAULT_UPLOAD_LIMITS,
  UPLOAD_EXTENSIONS,
  formatBytes,
  uploadExtension,
  type UploadLimits,
} from '@macvibes/shared/uploads';
import { makeAutoObservable, runInAction } from 'mobx';
import { toErrorMessage } from '../api/errors';
import { gqlRequest, gqlUpload } from '../api/graphqlClient';
import type { ChatAttachment } from '../api/types';

const ATTACHMENT_FIELDS = 'id name kind mediaType sizeBytes width height';

const PENDING_QUERY = /* GraphQL */ `
  query PendingAttachments($projectId: ID!) {
    pendingAttachments(projectId: $projectId) {
      ${ATTACHMENT_FIELDS}
    }
  }
`;

const UPLOAD_MUTATION = /* GraphQL */ `
  mutation UploadAttachment($projectId: ID!, $file: File!) {
    uploadAttachment(projectId: $projectId, file: $file) {
      ${ATTACHMENT_FIELDS}
    }
  }
`;

const REMOVE_MUTATION = /* GraphQL */ `
  mutation RemoveAttachment($id: ID!) {
    removeAttachment(id: $id)
  }
`;

/** Ein Eintrag im Eingabefeld: lädt noch, ist bereit oder wurde abgelehnt. */
export interface PendingAttachment {
  /** Lokaler Schlüssel (React-Key, Entfernen) — die Server-ID gibt es erst nach dem Upload. */
  key: string;
  name: string;
  sizeBytes: number;
  status: 'uploading' | 'ready' | 'error';
  /** Die geprüfte Datei auf dem Server — nur im Zustand `ready`. */
  attachment: ChatAttachment | null;
  /** Ablehnungsgrund — nur im Zustand `error`. */
  error: string | null;
}

/**
 * Datei-Anhänge im Eingabefeld des Chats: hochladen, Zustand je Datei,
 * entfernen, an die Nachricht übergeben. Geprüft wird auf dem SERVER — die
 * Vorprüfung hier (Endung, Größe, Anzahl) spart nur den Upload einer Datei,
 * die ohnehin abgelehnt würde.
 */
export class AttachmentsModel {
  items: PendingAttachment[] = [];
  /** Hinweis, der nicht an einer einzelnen Datei hängt (z. B. zu viele). */
  notice: string | null = null;
  projectId: string | null = null;
  /** Zählt Projektwechsel — ein verspäteter Upload gehört nicht ins neue Projekt. */
  private epoch = 0;
  private keyCounter = 0;

  constructor(private readonly limits: UploadLimits = DEFAULT_UPLOAD_LIMITS) {
    makeAutoObservable<this, 'epoch' | 'keyCounter' | 'limits'>(
      this,
      { epoch: false, keyCounter: false, limits: false },
      { autoBind: true },
    );
  }

  get ready(): ChatAttachment[] {
    return this.items.flatMap((item) => (item.attachment !== null ? [item.attachment] : []));
  }

  get hasReady(): boolean {
    return this.ready.length > 0;
  }

  get uploading(): boolean {
    return this.items.some((item) => item.status === 'uploading');
  }

  /** Projekt geöffnet: zeigen, was schon hochgeladen, aber noch nicht gesendet ist. */
  async open(projectId: string): Promise<void> {
    const epoch = ++this.epoch;
    this.projectId = projectId;
    this.items = [];
    this.notice = null;
    try {
      const data = await gqlRequest<{ pendingAttachments: ChatAttachment[] }>(PENDING_QUERY, {
        projectId,
      });
      const pending: unknown = data?.pendingAttachments;
      if (epoch !== this.epoch || !Array.isArray(pending)) return;
      runInAction(() => {
        // Inzwischen neu Hinzugefügtes behalten, Server-Stand davor.
        this.items = [
          ...(pending as ChatAttachment[]).map((a) => this.readyItem(a)),
          ...this.items,
        ];
      });
    } catch (err) {
      // Nicht fatal: ohne die Liste fehlen nur die Chips eines früheren Besuchs.
      console.error('AttachmentsModel.open fehlgeschlagen', err);
    }
  }

  close(): void {
    this.epoch += 1;
    this.projectId = null;
    this.items = [];
    this.notice = null;
  }

  /** Dateien aus Dateiauswahl, Drag & Drop oder Zwischenablage. */
  async add(files: readonly File[]): Promise<void> {
    const projectId = this.projectId;
    if (projectId === null || files.length === 0) return;
    const epoch = this.epoch;
    this.notice = null;

    const uploads: Promise<void>[] = [];
    for (const file of files) {
      const occupied = this.items.filter((item) => item.status !== 'error').length;
      if (occupied >= this.limits.maxFilesPerMessage) {
        this.notice = `Eine Nachricht kann höchstens ${this.limits.maxFilesPerMessage} Anhänge tragen.`;
        break;
      }
      const key = `anhang-${this.keyCounter++}`;
      const rejection = this.precheck(file);
      this.items.push({
        key,
        name: file.name,
        sizeBytes: file.size,
        status: rejection === null ? 'uploading' : 'error',
        attachment: null,
        error: rejection,
      });
      if (rejection === null) uploads.push(this.upload(epoch, projectId, key, file));
    }
    await Promise.all(uploads);
  }

  async remove(key: string): Promise<void> {
    const item = this.items.find((candidate) => candidate.key === key);
    if (item === undefined) return;
    this.items = this.items.filter((candidate) => candidate.key !== key);
    this.notice = null;
    if (item.attachment === null) return;
    try {
      await gqlRequest<{ removeAttachment: boolean }>(REMOVE_MUTATION, { id: item.attachment.id });
    } catch (err) {
      // Der Chip ist weg; bleibt die Datei auf dem Server liegen, räumt er sie
      // nach einem Tag selbst ab — melden, aber den Nutzer nicht aufhalten.
      console.error('AttachmentsModel.remove fehlgeschlagen', err);
    }
  }

  /** Übergibt die bereiten Anhänge an die Nachricht und nimmt sie aus dem Eingabefeld. */
  take(): ChatAttachment[] {
    const taken = this.ready;
    this.items = this.items.filter((item) => item.attachment === null);
    this.notice = null;
    return taken;
  }

  /** Das Senden schlug fehl — die Anhänge kommen zurück ins Eingabefeld. */
  restore(attachments: readonly ChatAttachment[]): void {
    this.items = [...attachments.map((a) => this.readyItem(a)), ...this.items];
  }

  private readyItem(attachment: ChatAttachment): PendingAttachment {
    return {
      key: `anhang-${this.keyCounter++}`,
      name: attachment.name,
      sizeBytes: attachment.sizeBytes,
      status: 'ready',
      attachment,
      error: null,
    };
  }

  private precheck(file: File): string | null {
    if (UPLOAD_EXTENSIONS[uploadExtension(file.name)] === undefined) {
      return `Dieser Dateityp wird nicht unterstützt. Erlaubt: ${Object.keys(UPLOAD_EXTENSIONS).join(', ')}.`;
    }
    if (file.size > this.limits.maxFileBytes) {
      return `Die Datei ist zu groß (${formatBytes(file.size)}, erlaubt ${formatBytes(this.limits.maxFileBytes)}).`;
    }
    return null;
  }

  private async upload(epoch: number, projectId: string, key: string, file: File): Promise<void> {
    let attachment: ChatAttachment | null = null;
    let error: string | null = null;
    try {
      const data = await gqlUpload<{ uploadAttachment: ChatAttachment }>(
        UPLOAD_MUTATION,
        { projectId },
        file,
      );
      attachment = data.uploadAttachment;
    } catch (err) {
      error = toErrorMessage(err);
    }
    // Projekt inzwischen gewechselt: der Eintrag ist ohnehin weg. Eine dort
    // noch fertig gewordene Datei zeigt das Projekt beim nächsten Öffnen wieder.
    if (epoch !== this.epoch) return;
    runInAction(() => {
      const item = this.items.find((candidate) => candidate.key === key);
      if (item === undefined) {
        // Während des Uploads entfernt — die Datei auf dem Server gleich mit.
        if (attachment !== null) void this.discard(attachment.id);
        return;
      }
      item.attachment = attachment;
      item.error = error;
      item.status = attachment !== null ? 'ready' : 'error';
    });
  }

  private async discard(id: string): Promise<void> {
    try {
      await gqlRequest<{ removeAttachment: boolean }>(REMOVE_MUTATION, { id });
    } catch (err) {
      console.error('AttachmentsModel: verwaister Upload liess sich nicht entfernen', err);
    }
  }
}
