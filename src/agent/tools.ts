import { tool } from "langchain";
import type { EventLogRepository } from "../repositories/EventLogRepository.js";
import type { CrmRepository } from "../repositories/CrmRepository.js";
import type { HandoffRepository } from "../repositories/HandoffRepository.js";
import type { LeadRepository } from "../repositories/LeadRepository.js";
import { ConversationNoteToolSchema, HandoffToolSchema, SyncCrmToolSchema, UpdateLeadToolSchema } from "../domain/schemas.js";
import type { LeadRecord } from "../domain/types.js";

export const buildAgentTools = (params: {
  lead: LeadRecord;
  leadRepository: LeadRepository;
  crmRepository: CrmRepository;
  handoffRepository: HandoffRepository;
  eventLogRepository: EventLogRepository;
  conversationId: string;
}) => {
  const updateLeadProfile = tool(
    async (input) => {
      const updatedLead = params.leadRepository.updateLead(params.lead.id, {
        fullName: input.fullName ?? params.lead.fullName,
        productInterest: input.productInterest ?? params.lead.productInterest,
        requestedAmount: input.requestedAmount ?? params.lead.requestedAmount,
        monthlyIncome: input.monthlyIncome ?? params.lead.monthlyIncome,
        employmentStatus: input.employmentStatus ?? params.lead.employmentStatus,
        intent: input.intent ?? params.lead.intent,
        interestLevel: input.interestLevel ?? params.lead.interestLevel,
        qualificationNotes: input.qualificationNotes ?? params.lead.qualificationNotes,
        objection: input.objection ?? params.lead.objection,
        status:
          input.intent === "quote" || input.intent === "information" || input.intent === "follow_up"
            ? "qualifying"
            : params.lead.status,
      });

      params.eventLogRepository.log({
        conversationId: params.conversationId,
        leadId: updatedLead.id,
        eventType: "tool.update_lead_profile",
        payload: input,
      });

      return JSON.stringify({
        status: "ok",
        leadId: updatedLead.id,
        updatedFields: Object.keys(input),
      });
    },
    {
      name: "update_lead_profile",
      description: "Update the lead profile when the user reveals qualification data or intent.",
      schema: UpdateLeadToolSchema,
    },
  );

  const syncCrmRecord = tool(
    async (input) => {
      const latestLead = params.leadRepository.getByConversationId(params.lead.conversationId);
      if (!latestLead) {
        throw new Error("Lead not found for CRM sync");
      }

      const crmRecord = params.crmRepository.upsert(
        latestLead.id,
        {
          reason: input.reason,
          contactId: latestLead.contactId,
          fullName: latestLead.fullName,
          productInterest: latestLead.productInterest,
          requestedAmount: latestLead.requestedAmount,
          monthlyIncome: latestLead.monthlyIncome,
          employmentStatus: latestLead.employmentStatus,
          intent: latestLead.intent,
          interestLevel: latestLead.interestLevel,
          leadStatus: latestLead.status,
        },
        latestLead.interestLevel === "high" ? "ready_for_sales" : "captured",
      );

      params.leadRepository.updateLead(latestLead.id, { crmRecordId: crmRecord.id });
      params.eventLogRepository.log({
        conversationId: params.conversationId,
        leadId: latestLead.id,
        eventType: "tool.sync_crm_record",
        payload: { reason: input.reason, crmRecordId: crmRecord.id },
      });

      return JSON.stringify({
        status: "ok",
        crmRecordId: crmRecord.id,
      });
    },
    {
      name: "sync_crm_record",
      description: "Upsert the current lead into the mock CRM when enough context exists or follow-up is needed.",
      schema: SyncCrmToolSchema,
    },
  );

  const requestHumanHandoff = tool(
    async (input) => {
      const handoff = params.handoffRepository.create({
        conversationId: params.conversationId,
        leadId: params.lead.id,
        reason: input.reason,
        priority: input.priority,
      });

      params.leadRepository.updateLead(params.lead.id, {
        handoffRequired: true,
        status: "pending_human",
      });

      params.eventLogRepository.log({
        conversationId: params.conversationId,
        leadId: params.lead.id,
        eventType: "tool.request_human_handoff",
        payload: { reason: input.reason, priority: input.priority, handoffId: handoff.id },
      });

      return JSON.stringify({
        status: "ok",
        handoffId: handoff.id,
      });
    },
    {
      name: "request_human_handoff",
      description: "Create a handoff request when the user must be escalated to a human operator.",
      schema: HandoffToolSchema,
    },
  );

  const appendConversationNote = tool(
    async (input) => {
      params.eventLogRepository.log({
        conversationId: params.conversationId,
        leadId: params.lead.id,
        eventType: "tool.append_conversation_note",
        payload: { note: input.note },
      });

      return JSON.stringify({
        status: "ok",
        stored: true,
      });
    },
    {
      name: "append_conversation_note",
      description: "Store a short internal note about the conversation for audit or future follow-up.",
      schema: ConversationNoteToolSchema,
    },
  );

  return [updateLeadProfile, syncCrmRecord, requestHumanHandoff, appendConversationNote];
};
