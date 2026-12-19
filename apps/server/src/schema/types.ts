import type { TemplateEntry } from '@macvibes/shared';
import { effectiveAgentModel, type AgentModelInfo } from '../agent/agentModel';
import type { VmMemory } from '../core/vmMemory';
import type { ChatAttachmentRow, ChatMessageRow, UserRow } from '../db/schema';
import type { ChatEventPayload } from '../services/chatService';
import type { ProjectWithOwner } from '../services/projectsService';
import { builder } from './builder';

/** GraphQL-Objekttypen — von den thematischen Schema-Dateien geteilt. */

export const UserRef = builder.objectRef<UserRow>('User');
UserRef.implement({
  fields: (t) => ({
    id: t.exposeID('id'),
    username: t.exposeString('username'),
    role: t.exposeString('role'),
    approved: t.exposeBoolean('approved'),
    createdAt: t.string({ resolve: (user) => user.createdAt.toISOString() }),
  }),
});

export const TemplateRef = builder.objectRef<TemplateEntry>('Template');
TemplateRef.implement({
  fields: (t) => ({
    name: t.exposeString('name'),
    description: t.exposeString('description'),
    dir: t.exposeString('dir'),
  }),
});

/**
 * Arbeitsspeicher der Projekt-VM (Speicheranzeige der Live-Session). Float
 * statt Int: GraphQL-Int ist 32 Bit, Bytes einer 4-GiB-VM passen nicht hinein.
 */
export const VmMemoryRef = builder.objectRef<VmMemory>('VmMemory');
VmMemoryRef.implement({
  fields: (t) => ({
    totalBytes: t.exposeFloat('totalBytes'),
    availableBytes: t.exposeFloat('availableBytes'),
    usedBytes: t.float({ resolve: (memory) => memory.totalBytes - memory.availableBytes }),
  }),
});

export const ProjectRef = builder.objectRef<ProjectWithOwner>('Project');
ProjectRef.implement({
  fields: (t) => ({
    id: t.exposeID('id'),
    name: t.exposeString('name'),
    templateDir: t.exposeString('templateDir'),
    owner: t.field({ type: UserRef, resolve: (project) => project.owner }),
    /** Gewähltes Agenten-Modell (Dropdown im Chat, pro Projekt). */
    // Das WIRKSAME Modell: steht das gespeicherte nicht (mehr) im Katalog,
    // zeigt das Dropdown den Default — damit läuft auch der nächste Turn.
    agentModel: t.string({ resolve: (project) => effectiveAgentModel(project.agentModel) }),
    createdAt: t.string({ resolve: (project) => project.createdAt.toISOString() }),
    lastActivityAt: t.string({ resolve: (project) => project.lastActivityAt.toISOString() }),
    sandboxStatus: t.string({
      resolve: (project, _args, ctx) => ctx.sandboxManager.status(project.id),
    }),
    /** Läuft gerade ein Agent-Turn? Fürs "arbeitet" auf der Projektkarte. */
    turnActive: t.boolean({
      resolve: (project, _args, ctx) => ctx.chatService.isTurnActive(project.id),
    }),
    previewStatus: t.string({
      resolve: (project, _args, ctx) => ctx.sandboxManager.previewStatus(project.id),
    }),
    /** Speicher der laufenden VM, alle 10 s aus der VM gemeldet — sonst null. */
    vmMemory: t.field({
      type: VmMemoryRef,
      nullable: true,
      resolve: (project, _args, ctx) => ctx.sandboxManager.vmMemory(project.id),
    }),
  }),
});

export const ChatAttachmentRef = builder.objectRef<ChatAttachmentRow>('ChatAttachment');
ChatAttachmentRef.implement({
  fields: (t) => ({
    id: t.exposeID('id'),
    name: t.exposeString('name'),
    kind: t.exposeString('kind'),
    mediaType: t.exposeString('mediaType'),
    sizeBytes: t.exposeInt('sizeBytes'),
    width: t.exposeInt('width', { nullable: true }),
    height: t.exposeInt('height', { nullable: true }),
  }),
});

export const ChatMessageRef = builder.objectRef<ChatMessageRow>('ChatMessage');
ChatMessageRef.implement({
  fields: (t) => ({
    id: t.exposeID('id'),
    projectId: t.exposeString('projectId'),
    turnId: t.exposeString('turnId'),
    role: t.exposeString('role'),
    content: t.exposeString('content'),
    /** Datei-Anhänge — nur Nutzernachrichten tragen welche. */
    attachments: t.field({
      type: [ChatAttachmentRef],
      resolve: (message, _args, ctx) =>
        message.role === 'user' ? ctx.uploads.forTurn(message.turnId) : [],
    }),
    createdAt: t.string({ resolve: (message) => message.createdAt.toISOString() }),
  }),
});

export const ChatEventRef = builder.objectRef<ChatEventPayload>('ChatEvent');
ChatEventRef.implement({
  fields: (t) => ({
    message: t.field({ type: ChatMessageRef, resolve: (payload) => payload.message }),
    turnActive: t.exposeBoolean('turnActive'),
  }),
});

export const AgentModelRef = builder.objectRef<AgentModelInfo>('AgentModel');
AgentModelRef.implement({
  fields: (t) => ({
    id: t.exposeID('id'),
    label: t.exposeString('label'),
  }),
});
