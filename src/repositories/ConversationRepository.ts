import type { DatabaseSync } from "node:sqlite";
import type { Channel, ConversationMemory, ConversationRecord, MessageRecord, MessageRole } from "../domain/types.js";
import { createId } from "../shared/id.js";
import { parseJson, toJson } from "../shared/json.js";

const defaultMemory = (): ConversationMemory => ({
  summary: "New conversation. No lead facts confirmed yet.",
  knownFacts: {},
  openQuestions: ["Confirm intent and collect qualification data."],
  lastIntent: "unknown",
  lastInterestLevel: "low",
  lastObjection: "none",
  needsHuman: false,
});

export class ConversationRepository {
  constructor(private readonly db: DatabaseSync) {}

  getOrCreate(contactId: string, channel: Channel): ConversationRecord {
    const existing = this.db
      .prepare(
        `SELECT id, channel, contact_id, status, memory_json, created_at, updated_at
         FROM conversations
         WHERE contact_id = ? AND channel = ?`,
      )
      .get(contactId, channel) as
      | {
          id: string;
          channel: Channel;
          contact_id: string;
          status: string;
          memory_json: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    if (existing) {
      return {
        id: existing.id,
        channel: existing.channel,
        contactId: existing.contact_id,
        status: existing.status,
        memory: parseJson(existing.memory_json, defaultMemory()),
        createdAt: existing.created_at,
        updatedAt: existing.updated_at,
      };
    }

    const now = new Date().toISOString();
    const id = createId();
    const memory = defaultMemory();

    this.db
      .prepare(
        `INSERT INTO conversations (id, channel, contact_id, status, memory_json, created_at, updated_at)
         VALUES (?, ?, ?, 'active', ?, ?, ?)`,
      )
      .run(id, channel, contactId, toJson(memory), now, now);

    return {
      id,
      channel,
      contactId,
      status: "active",
      memory,
      createdAt: now,
      updatedAt: now,
    };
  }

  updateMemory(conversationId: string, memory: ConversationMemory): void {
    const now = new Date().toISOString();

    this.db
      .prepare(
        `UPDATE conversations
         SET memory_json = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(toJson(memory), now, conversationId);
  }

  addMessage(params: {
    conversationId: string;
    role: MessageRole;
    channel: Channel;
    content: string;
    metadata?: Record<string, unknown>;
  }): MessageRecord {
    const now = new Date().toISOString();
    const id = createId();

    this.db
      .prepare(
        `INSERT INTO messages (id, conversation_id, role, channel, content, metadata_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        params.conversationId,
        params.role,
        params.channel,
        params.content,
        toJson(params.metadata ?? {}),
        now,
      );

    this.db
      .prepare(`UPDATE conversations SET updated_at = ? WHERE id = ?`)
      .run(now, params.conversationId);

    return {
      id,
      conversationId: params.conversationId,
      role: params.role,
      channel: params.channel,
      content: params.content,
      metadata: params.metadata ?? {},
      createdAt: now,
    };
  }

  listRecentMessages(conversationId: string, limit = 8): MessageRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, conversation_id, role, channel, content, metadata_json, created_at
         FROM messages
         WHERE conversation_id = ?
         ORDER BY created_at DESC
         LIMIT ?`,
      )
      .all(conversationId, limit) as Array<{
      id: string;
      conversation_id: string;
      role: MessageRole;
      channel: Channel;
      content: string;
      metadata_json: string;
      created_at: string;
    }>;

    return rows
      .reverse()
      .map((row) => ({
        id: row.id,
        conversationId: row.conversation_id,
        role: row.role,
        channel: row.channel,
        content: row.content,
        metadata: parseJson(row.metadata_json, {}),
        createdAt: row.created_at,
      }));
  }

  getConversationTimeline(conversationId: string): { conversation: ConversationRecord | null; messages: MessageRecord[] } {
    const conversationRow = this.db
      .prepare(
        `SELECT id, channel, contact_id, status, memory_json, created_at, updated_at
         FROM conversations
         WHERE id = ?`,
      )
      .get(conversationId) as
      | {
          id: string;
          channel: Channel;
          contact_id: string;
          status: string;
          memory_json: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    if (!conversationRow) {
      return { conversation: null, messages: [] };
    }

    return {
      conversation: {
        id: conversationRow.id,
        channel: conversationRow.channel,
        contactId: conversationRow.contact_id,
        status: conversationRow.status,
        memory: parseJson(conversationRow.memory_json, defaultMemory()),
        createdAt: conversationRow.created_at,
        updatedAt: conversationRow.updated_at,
      },
      messages: this.listRecentMessages(conversationId, 100),
    };
  }
}
