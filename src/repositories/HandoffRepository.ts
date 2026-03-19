import type { DatabaseSync } from "node:sqlite";
import { createId } from "../shared/id.js";

export interface HandoffRecord {
  id: string;
  conversationId: string;
  leadId: string;
  reason: string;
  priority: "normal" | "high";
  status: string;
  createdAt: string;
  updatedAt: string;
}

export class HandoffRepository {
  constructor(private readonly db: DatabaseSync) {}

  findOpenByConversation(conversationId: string): HandoffRecord | null {
    const row = this.db
      .prepare(`SELECT * FROM handoff_requests WHERE conversation_id = ? AND status = 'open' LIMIT 1`)
      .get(conversationId) as
      | {
          id: string;
          conversation_id: string;
          lead_id: string;
          reason: string;
          priority: "normal" | "high";
          status: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      conversationId: row.conversation_id,
      leadId: row.lead_id,
      reason: row.reason,
      priority: row.priority,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  create(params: {
    conversationId: string;
    leadId: string;
    reason: string;
    priority: "normal" | "high";
  }): HandoffRecord {
    const id = createId();
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO handoff_requests (id, conversation_id, lead_id, reason, priority, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'open', ?, ?)`,
      )
      .run(id, params.conversationId, params.leadId, params.reason, params.priority, now, now);

    return {
      id,
      conversationId: params.conversationId,
      leadId: params.leadId,
      reason: params.reason,
      priority: params.priority,
      status: "open",
      createdAt: now,
      updatedAt: now,
    };
  }

  listOpen(): HandoffRecord[] {
    const rows = this.db
      .prepare(`SELECT * FROM handoff_requests WHERE status = 'open' ORDER BY created_at DESC`)
      .all() as Array<{
      id: string;
      conversation_id: string;
      lead_id: string;
      reason: string;
      priority: "normal" | "high";
      status: string;
      created_at: string;
      updated_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      conversationId: row.conversation_id,
      leadId: row.lead_id,
      reason: row.reason,
      priority: row.priority,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }
}
