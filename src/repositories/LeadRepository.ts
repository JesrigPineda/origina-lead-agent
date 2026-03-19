import type { DatabaseSync } from "node:sqlite";
import type { InterestLevel, LeadIntent, LeadRecord, LeadStatus, ObjectionType } from "../domain/types.js";
import { createId } from "../shared/id.js";

type LeadRow = {
  id: string;
  conversation_id: string;
  contact_id: string;
  full_name: string | null;
  phone: string | null;
  product_interest: string | null;
  requested_amount: number | null;
  monthly_income: number | null;
  employment_status: string | null;
  intent: LeadIntent;
  interest_level: InterestLevel;
  status: LeadStatus;
  objection: ObjectionType;
  handoff_required: number;
  qualification_notes: string | null;
  crm_record_id: string | null;
  created_at: string;
  updated_at: string;
};

const mapLead = (row: LeadRow): LeadRecord => ({
  id: row.id,
  conversationId: row.conversation_id,
  contactId: row.contact_id,
  fullName: row.full_name,
  phone: row.phone,
  productInterest: row.product_interest,
  requestedAmount: row.requested_amount,
  monthlyIncome: row.monthly_income,
  employmentStatus: row.employment_status,
  intent: row.intent,
  interestLevel: row.interest_level,
  status: row.status,
  objection: row.objection,
  handoffRequired: Boolean(row.handoff_required),
  qualificationNotes: row.qualification_notes,
  crmRecordId: row.crm_record_id,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export class LeadRepository {
  constructor(private readonly db: DatabaseSync) {}

  getOrCreate(conversationId: string, contactId: string): LeadRecord {
    const existing = this.getByConversationId(conversationId);
    if (existing) {
      return existing;
    }

    const now = new Date().toISOString();
    const id = createId();

    this.db
      .prepare(
        `INSERT INTO leads (
          id, conversation_id, contact_id, full_name, phone, product_interest,
          requested_amount, monthly_income, employment_status, intent,
          interest_level, status, objection, handoff_required, qualification_notes,
          crm_record_id, created_at, updated_at
        ) VALUES (?, ?, ?, NULL, ?, NULL, NULL, NULL, NULL, 'unknown', 'low', 'new', 'none', 0, NULL, NULL, ?, ?)`,
      )
      .run(id, conversationId, contactId, contactId, now, now);

    return this.getByConversationId(conversationId)!;
  }

  getByConversationId(conversationId: string): LeadRecord | null {
    const row = this.db
      .prepare(`SELECT * FROM leads WHERE conversation_id = ?`)
      .get(conversationId) as LeadRow | undefined;

    return row ? mapLead(row) : null;
  }

  listAll(): LeadRecord[] {
    const rows = this.db
      .prepare(`SELECT * FROM leads ORDER BY updated_at DESC`)
      .all() as LeadRow[];

    return rows.map(mapLead);
  }

  updateLead(
    leadId: string,
    updates: Partial<{
      fullName: string | null;
      phone: string | null;
      productInterest: string | null;
      requestedAmount: number | null;
      monthlyIncome: number | null;
      employmentStatus: string | null;
      intent: LeadIntent;
      interestLevel: InterestLevel;
      status: LeadStatus;
      objection: ObjectionType;
      handoffRequired: boolean;
      qualificationNotes: string | null;
      crmRecordId: string | null;
    }>,
  ): LeadRecord {
    const current = this.db.prepare(`SELECT * FROM leads WHERE id = ?`).get(leadId) as LeadRow | undefined;
    if (!current) {
      throw new Error(`Lead ${leadId} not found`);
    }

    const next = {
      full_name: updates.fullName ?? current.full_name,
      phone: updates.phone ?? current.phone,
      product_interest: updates.productInterest ?? current.product_interest,
      requested_amount: updates.requestedAmount ?? current.requested_amount,
      monthly_income: updates.monthlyIncome ?? current.monthly_income,
      employment_status: updates.employmentStatus ?? current.employment_status,
      intent: updates.intent ?? current.intent,
      interest_level: updates.interestLevel ?? current.interest_level,
      status: updates.status ?? current.status,
      objection: updates.objection ?? current.objection,
      handoff_required:
        updates.handoffRequired === undefined ? current.handoff_required : Number(updates.handoffRequired),
      qualification_notes: updates.qualificationNotes ?? current.qualification_notes,
      crm_record_id: updates.crmRecordId ?? current.crm_record_id,
      updated_at: new Date().toISOString(),
    };

    this.db
      .prepare(
        `UPDATE leads
         SET full_name = ?, phone = ?, product_interest = ?, requested_amount = ?, monthly_income = ?,
             employment_status = ?, intent = ?, interest_level = ?, status = ?, objection = ?,
             handoff_required = ?, qualification_notes = ?, crm_record_id = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        next.full_name,
        next.phone,
        next.product_interest,
        next.requested_amount,
        next.monthly_income,
        next.employment_status,
        next.intent,
        next.interest_level,
        next.status,
        next.objection,
        next.handoff_required,
        next.qualification_notes,
        next.crm_record_id,
        next.updated_at,
        leadId,
      );

    return this.getByConversationId(current.conversation_id)!;
  }
}
