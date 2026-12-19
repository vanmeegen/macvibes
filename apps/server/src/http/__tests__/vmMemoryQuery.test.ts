import { describe, expect, test } from 'bun:test';
import { DEFAULT_UPLOAD_LIMITS } from '@macvibes/shared';
import { FakeAgentRunner } from '../../agent/fakeRunner';
import { loadConfig } from '../../config';
import type { VmMemory } from '../../core/vmMemory';
import { projects } from '../../db/schema';
import { SandboxManager } from '../../sandbox/sandboxManager';
import type { SandboxHandle, SandboxProvider } from '../../sandbox/provider';
import { ChatService } from '../../services/chatService';
import { UploadStore } from '../../services/uploads/uploadStore';
import { createTestDb, createUser } from '../../testing/testUtils';
import { createAppYoga } from '../createAppYoga';

/** Speicheranzeige der Live-Session: Project.vmMemory über die echte GraphQL-Schicht. */

const HOST = 'mac.local:4000';

interface ProjectsData {
  projects: Array<{
    id: string;
    vmMemory: { totalBytes: number; availableBytes: number; usedBytes: number } | null;
  }>;
}

async function setup(memory: VmMemory | null) {
  const db = createTestDb();
  const owner = await createUser(db, 'marco');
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
      return {
        previewHostPort: 1,
        previewStatus: () => 'ready' as const,
        vmMemory: () => memory,
        stop: async () => {},
      };
    },
  };
  const sandboxManager = new SandboxManager({
    provider,
    graceMs: 1000,
    idleMs: 1000,
    maxSandboxes: 8,
  });
  const uploads = new UploadStore({
    db,
    macvibesHome: '/nonexistent/macvibes-test',
    limits: DEFAULT_UPLOAD_LIMITS,
  });
  const chatService = new ChatService(
    db,
    new FakeAgentRunner(1),
    {},
    { uploads, prewarmEnabled: false },
  );
  const config = { ...loadConfig(), rateLimitDisabled: true };
  const yoga = createAppYoga({
    db,
    config,
    sandboxManager,
    chatService,
    uploads,
    maxUploadBytes: DEFAULT_UPLOAD_LIMITS.maxFileBytes,
  });

  const post = (body: unknown, cookie = '') =>
    yoga.fetch(
      new Request(`http://${HOST}/graphql`, {
        method: 'POST',
        headers: { host: HOST, 'content-type': 'application/json', cookie },
        body: JSON.stringify(body),
      }),
      { ip: null },
    );
  const login = await post({
    query: 'mutation { login(username: "marco", password: "sicheres-passwort") { id } }',
  });
  const cookie = login.headers.get('set-cookie')?.split(';')[0] ?? '';

  const vmMemory = async () => {
    const res = await post(
      { query: '{ projects { id vmMemory { totalBytes availableBytes usedBytes } } }' },
      cookie,
    );
    const body = (await res.json()) as { data?: ProjectsData; errors?: unknown };
    expect(body.errors).toBeUndefined();
    return body.data?.projects.find((p) => p.id === 'p1')?.vmMemory;
  };

  const enter = () =>
    sandboxManager.enter(
      {
        projectId: 'p1',
        branchName: 'marco/projekt',
        workspaceDir: '/tmp/fake/p1',
        templateDir: 'pwa',
        devCommand: 'bun run dev',
        previewPort: 5173,
      },
      owner.id,
    );

  return { vmMemory, enter };
}

describe('Project.vmMemory (Speicheranzeige der Live-Session)', () => {
  test('ohne laufende Sandbox: null', async () => {
    const { vmMemory } = await setup({ totalBytes: 8, availableBytes: 2 });
    expect(await vmMemory()).toBeNull();
  });

  test('laufende VM: Gesamt, verfügbar und belegt — auch jenseits von 2 GiB (kein Int32)', async () => {
    const total = 4 * 1024 ** 3;
    const { vmMemory, enter } = await setup({ totalBytes: total, availableBytes: 1024 ** 3 });
    await enter();
    expect(await vmMemory()).toEqual({
      totalBytes: total,
      availableBytes: 1024 ** 3,
      usedBytes: total - 1024 ** 3,
    });
  });

  test('laufende Sandbox ohne Befund: null', async () => {
    const { vmMemory, enter } = await setup(null);
    await enter();
    expect(await vmMemory()).toBeNull();
  });
});
