import type { DatabaseSync } from "node:sqlite";
import { createId } from "../shared/id.js";
import { parseJson, toJson } from "../shared/json.js";

export interface CrmRecord {
  id: string;
  leadId: string;
  externalStatus: string;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export class CrmRepository {
  constructor(private readonly db: DatabaseSync) {}

  upsert(leadId: string, payload: Record<string, unknown>, externalStatus = "synced"): CrmRecord {
    const existing = this.db
      .prepare(`SELECT * FROM crm_records WHERE lead_id = ?`)
      .get(leadId) as
      | {
          id: string;
          lead_id: string;
          external_status: string;
          payload_json: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    const now = new Date().toISOString();

    if (existing) {
      this.db
        .prepare(`UPDATE crm_records SET external_status = ?, payload_json = ?, updated_at = ? WHERE lead_id = ?`)
        .run(externalStatus, toJson(payload), now, leadId);

      return {
        id: existing.id,
        leadId,
        externalStatus,
        payload,
        createdAt: existing.created_at,
        updatedAt: now,
      };
    }

    const id = createId();
    this.db
      .prepare(
        `INSERT INTO crm_records (id, lead_id, external_status, payload_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(id, leadId, externalStatus, toJson(payload), now, now);

    return {
      id,
      leadId,
      externalStatus,
      payload,
      createdAt: now,
      updatedAt: now,
    };
  }

  listAll(): CrmRecord[] {
    const rows = this.db
      .prepare(`SELECT * FROM crm_records ORDER BY updated_at DESC`)
      .all() as Array<{
      id: string;
      lead_id: string;
      external_status: string;
      payload_json: string;
      created_at: string;
      updated_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      leadId: row.lead_id,
      externalStatus: row.external_status,
      payload: parseJson(row.payload_json, {}),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }
}
