import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_UPLOAD_LIMITS } from '@macvibes/shared';
import { FakeAgentRunner } from '../../agent/fakeRunner';
import { loadConfig } from '../../config';
import { uploadsDirFor } from '../../core/workspaceService';
import { projects } from '../../db/schema';
import { SandboxManager } from '../../sandbox/sandboxManager';
import type { SandboxHandle, SandboxProvider } from '../../sandbox/provider';
import { ChatService } from '../../services/chatService';
import { UploadStore } from '../../services/uploads/uploadStore';
import { docx, pdf, png } from '../../services/uploads/__tests__/fixtures';
import {
  createTempDir,
  createTestDb,
  createUser,
  trackTempDirs,
  waitFor,
} from '../../testing/testUtils';
import { createAppYoga } from '../createAppYoga';

/**
 * Der ganze Weg einer hochgeladenen Datei über die echte HTTP-/GraphQL-Schicht:
 * Multipart-Upload → Prüfung → Ablage → Senden mit Anhang → der Agent bekommt
 * sie → die Nachricht zeigt sie.
 */

const HOST = 'mac.local:4000';
const dirs = trackTempDirs();

interface GraphQLBody<T> {
  data?: T;
  errors?: { message: string }[];
}

async function setup(maxUploadBytes = DEFAULT_UPLOAD_LIMITS.maxFileBytes) {
  const db = createTestDb();
  const home = await createTempDir('macvibes-uploadflow-');
  dirs.push(home);
  const owner = await createUser(db, 'marco');
  await createUser(db, 'gast');
  await db.insert(projects).values({
    id: 'p1',
    name: 'Projekt',
    branchName: 'marco/projekt',
    templateDir: 'pwa',
    devCommand: 'bun run dev',
    previewPort: 5173,
    ownerId: owner.id,
  });
  const provider: SandboxProvider = {
    async start(): Promise<SandboxHandle> {
      return { previewHostPort: 1, previewStatus: () => 'ready' as const, stop: async () => {} };
    },
  };
  const sandboxManager = new SandboxManager({
    provider,
    graceMs: 1000,
    idleMs: 1000,
    maxSandboxes: 8,
  });
  const uploads = new UploadStore({ db, macvibesHome: home, limits: DEFAULT_UPLOAD_LIMITS });
  const chatService = new ChatService(
    db,
    new FakeAgentRunner(1),
    {},
    { uploads, prewarmEnabled: false },
  );
  const config = { ...loadConfig(), macvibesHome: home, rateLimitDisabled: true };
  const yoga = createAppYoga({ db, config, sandboxManager, chatService, uploads, maxUploadBytes });

  const login = async (username: string): Promise<string> => {
    const res = await yoga.fetch(
      new Request(`http://${HOST}/graphql`, {
        method: 'POST',
        headers: { host: HOST, 'content-type': 'application/json' },
        body: JSON.stringify({
          query: `mutation { login(username: "${username}", password: "sicheres-passwort") { id } }`,
        }),
      }),
      { ip: null },
    );
    const cookie = res.headers.get('set-cookie');
    if (cookie === null) throw new Error(`Login ohne Cookie: ${await res.text()}`);
    return cookie.split(';')[0] ?? '';
  };

  const query = async <T>(
    cookie: string,
    document: string,
    variables: Record<string, unknown> = {},
  ) => {
    const res = await yoga.fetch(
      new Request(`http://${HOST}/graphql`, {
        method: 'POST',
        headers: { host: HOST, 'content-type': 'application/json', cookie },
        body: JSON.stringify({ query: document, variables }),
      }),
      { ip: null },
    );
    return (await res.json()) as GraphQLBody<T>;
  };

  const upload = async (cookie: string, name: string, bytes: Uint8Array) => {
    const form = new FormData();
    form.set(
      'operations',
      JSON.stringify({
        query:
          'mutation ($projectId: ID!, $file: File!) { uploadAttachment(projectId: $projectId, file: $file) { id name kind sizeBytes width height } }',
        variables: { projectId: 'p1', file: null },
      }),
    );
    form.set('map', JSON.stringify({ 0: ['variables.file'] }));
    form.set('0', new File([bytes.slice().buffer as ArrayBuffer], name));
    // Über eine echte Request-Instanz serialisieren, damit Content-Type (mit
    // Trenner) UND Content-Length so entstehen wie im Browser.
    const serialized = new Response(form);
    const contentType = serialized.headers.get('content-type') ?? '';
    const body = await serialized.arrayBuffer();
    const res = await yoga.fetch(
      new Request(`http://${HOST}/graphql`, {
        method: 'POST',
        headers: {
          host: HOST,
          cookie,
          'content-type': contentType,
          'content-length': String(body.byteLength),
        },
        body,
      }),
      { ip: null },
    );
    return {
      status: res.status,
      body: (await res.json()) as GraphQLBody<{
        uploadAttachment: {
          id: string;
          name: string;
          kind: string;
          sizeBytes: number;
          width: number | null;
        };
      }>,
    };
  };

  return { home, login, query, upload };
}

const MESSAGES =
  '{ chatMessages(projectId: "p1") { role content attachments { name kind sizeBytes } } }';

describe('Datei-Upload über GraphQL', () => {
  test('hochladen, senden — der Agent bekommt den Anhang, die Nachricht zeigt ihn', async () => {
    const { home, login, query, upload } = await setup();
    const cookie = await login('marco');

    const bild = await upload(cookie, 'Skizze.png', png(640, 480));
    expect(bild.body.errors).toBeUndefined();
    expect(bild.body.data?.uploadAttachment).toMatchObject({
      name: 'Skizze.png',
      kind: 'png',
      width: 640,
    });
    const dok = await upload(cookie, 'Bericht.pdf', pdf());
    const ids = [bild.body.data?.uploadAttachment.id, dok.body.data?.uploadAttachment.id];
    expect(existsSync(join(uploadsDirFor(home, 'p1'), String(ids[0]), 'Skizze.png'))).toBe(true);

    const pending = await query<{ pendingAttachments: { name: string }[] }>(
      cookie,
      '{ pendingAttachments(projectId: "p1") { name } }',
    );
    expect(pending.data?.pendingAttachments.map((a) => a.name)).toEqual([
      'Skizze.png',
      'Bericht.pdf',
    ]);

    const sent = await query(
      cookie,
      'mutation ($ids: [ID!]) { sendMessage(projectId: "p1", text: "Was ist das?", attachmentIds: $ids) }',
      { ids },
    );
    expect(sent.errors).toBeUndefined();

    type Messages = {
      chatMessages: { role: string; content: string; attachments: { name: string }[] }[];
    };
    let messages: Messages['chatMessages'] = [];
    await waitFor(async () => {
      messages = (await query<Messages>(cookie, MESSAGES)).data?.chatMessages ?? [];
      return messages.some((m) => m.role === 'assistant' && m.content.includes('Bericht.pdf'));
    });
    const user = messages.find((m) => m.role === 'user');
    expect(user?.attachments.map((a) => a.name)).toEqual(['Skizze.png', 'Bericht.pdf']);
    const assistant = messages.find((m) => m.role === 'assistant');
    expect(assistant?.content).toContain('[Anhänge: Skizze.png, Bericht.pdf]');
    expect(assistant?.attachments).toEqual([]);

    const danach = await query<{ pendingAttachments: unknown[] }>(
      cookie,
      '{ pendingAttachments(projectId: "p1") { name } }',
    );
    expect(danach.data?.pendingAttachments).toEqual([]);
  });

  test('nur Anhang, kein Text: die Nachricht bekommt den Standardsatz', async () => {
    const { login, query, upload } = await setup();
    const cookie = await login('marco');
    const dok = await upload(cookie, 'Bericht.pdf', pdf());
    const sent = await query(
      cookie,
      'mutation ($ids: [ID!]) { sendMessage(projectId: "p1", text: "  ", attachmentIds: $ids) }',
      { ids: [dok.body.data?.uploadAttachment.id] },
    );
    expect(sent.errors).toBeUndefined();
    const messages = await query<{ chatMessages: { role: string; content: string }[] }>(
      cookie,
      MESSAGES,
    );
    expect(messages.data?.chatMessages[0]?.content).toBe(
      'Bitte sieh dir die angehängten Dateien an.',
    );
  });

  test('eine abgelehnte Datei kommt mit ihrer Begründung zurück', async () => {
    const { home, login, upload } = await setup();
    const cookie = await login('marco');
    const res = await upload(
      cookie,
      'makro.docx',
      docx([{ name: 'word/vbaProject.bin', content: 'x' }]),
    );
    expect(res.body.errors?.[0]?.message).toContain('Makros');
    expect(existsSync(uploadsDirFor(home, 'p1'))).toBe(false);
  });

  test('ohne Anmeldung kein Upload', async () => {
    const { upload } = await setup();
    const res = await upload('', 'a.png', png(1, 1));
    expect(res.body.errors?.[0]?.message).toContain('Nicht angemeldet');
  });

  test('fremdes Projekt: kein Upload', async () => {
    const { login, upload } = await setup();
    const res = await upload(await login('gast'), 'a.png', png(1, 1));
    expect(res.body.errors?.[0]?.message).toContain('Eigentümer');
  });

  test('zu grosser Request wird abgewiesen, bevor der Body gelesen wird', async () => {
    const { login, upload } = await setup(1024);
    const res = await upload(await login('marco'), 'gross.pdf', pdf('x'.repeat(200_000)));
    expect(res.status).toBe(413);
    expect(res.body.errors?.[0]?.message).toContain('zu groß');
  });

  test('ein Anhang lässt sich nur einmal senden', async () => {
    const { login, query, upload } = await setup();
    const cookie = await login('marco');
    const id = (await upload(cookie, 'a.png', png(1, 1))).body.data?.uploadAttachment.id;
    const send = () =>
      query(
        cookie,
        'mutation ($ids: [ID!]) { sendMessage(projectId: "p1", text: "x", attachmentIds: $ids) }',
        {
          ids: [id],
        },
      );
    expect((await send()).errors).toBeUndefined();
    expect((await send()).errors?.[0]?.message).toContain('nicht mehr verfügbar');
  });

  test('ein wartender Anhang lässt sich entfernen', async () => {
    const { login, query, upload } = await setup();
    const cookie = await login('marco');
    const id = (await upload(cookie, 'a.png', png(1, 1))).body.data?.uploadAttachment.id;
    const removed = await query(cookie, 'mutation ($id: ID!) { removeAttachment(id: $id) }', {
      id,
    });
    expect(removed.errors).toBeUndefined();
    const pending = await query<{ pendingAttachments: unknown[] }>(
      cookie,
      '{ pendingAttachments(projectId: "p1") { name } }',
    );
    expect(pending.data?.pendingAttachments).toEqual([]);
  });
});
