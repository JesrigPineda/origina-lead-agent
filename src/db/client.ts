import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Env } from "../config/env.js";

export const createDb = (config: Env) => {
  const dbPath = resolve(process.cwd(), config.DB_PATH);
  mkdirSync(dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      channel TEXT NOT NULL,
      contact_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      memory_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_conversations_contact_channel
      ON conversations(contact_id, channel);

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      channel TEXT NOT NULL,
      content TEXT NOT NULL,
      metadata_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id)
    );

    CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
      ON messages(conversation_id, created_at);

    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL UNIQUE,
      contact_id TEXT NOT NULL,
      full_name TEXT,
      phone TEXT,
      product_interest TEXT,
      requested_amount REAL,
      monthly_income REAL,
      employment_status TEXT,
      intent TEXT NOT NULL,
      interest_level TEXT NOT NULL,
      status TEXT NOT NULL,
      objection TEXT NOT NULL,
      handoff_required INTEGER NOT NULL DEFAULT 0,
      qualification_notes TEXT,
      crm_record_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id)
    );

    CREATE TABLE IF NOT EXISTS crm_records (
      id TEXT PRIMARY KEY,
      lead_id TEXT NOT NULL UNIQUE,
      external_status TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (lead_id) REFERENCES leads(id)
    );

    CREATE TABLE IF NOT EXISTS handoff_requests (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id),
      FOREIGN KEY (lead_id) REFERENCES leads(id)
    );

    CREATE TABLE IF NOT EXISTS event_logs (
      id TEXT PRIMARY KEY,
      conversation_id TEXT,
      lead_id TEXT,
      event_type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  return db;
};

export type SqliteDatabase = ReturnType<typeof createDb>;
