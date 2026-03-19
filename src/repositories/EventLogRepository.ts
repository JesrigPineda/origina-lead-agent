import type { DatabaseSync } from "node:sqlite";
import type { EventLogRecord } from "../domain/types.js";
import { createId } from "../shared/id.js";
import { parseJson, toJson } from "../shared/json.js";

export class EventLogRepository {
  constructor(private readonly db: DatabaseSync) {}

  log(params: {
    conversationId?: string | null;
    leadId?: string | null;
    eventType: string;
    payload?: Record<string, unknown>;
  }): EventLogRecord {
    const id = createId();
    const createdAt = new Date().toISOString();
    const payload = params.payload ?? {};

    this.db
      .prepare(
        `INSERT INTO event_logs (id, conversation_id, lead_id, event_type, payload_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(id, params.conversationId ?? null, params.leadId ?? null, params.eventType, toJson(payload), createdAt);

    return {
      id,
      conversationId: params.conversationId ?? null,
      leadId: params.leadId ?? null,
      eventType: params.eventType,
      payload,
      createdAt,
    };
  }

  listByConversation(conversationId: string): EventLogRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, conversation_id, lead_id, event_type, payload_json, created_at
         FROM event_logs
         WHERE conversation_id = ?
         ORDER BY created_at ASC`,
      )
      .all(conversationId) as Array<{
      id: string;
      conversation_id: string | null;
      lead_id: string | null;
      event_type: string;
      payload_json: string;
      created_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      conversationId: row.conversation_id,
      leadId: row.lead_id,
      eventType: row.event_type,
      payload: parseJson(row.payload_json, {}),
      createdAt: row.created_at,
    }));
  }
}
