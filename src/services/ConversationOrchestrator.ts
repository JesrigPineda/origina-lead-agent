import type { FastifyBaseLogger } from "fastify";
import type { AgentStructuredResponse } from "../domain/schemas.js";
import type { Channel, LeadRecord } from "../domain/types.js";
import type { LeadQualificationAgent } from "../agent/LeadQualificationAgent.js";
import type { ConversationRepository } from "../repositories/ConversationRepository.js";
import type { EventLogRepository } from "../repositories/EventLogRepository.js";
import type { HandoffRepository } from "../repositories/HandoffRepository.js";
import type { LeadRepository } from "../repositories/LeadRepository.js";
import type { MemoryService } from "./MemoryService.js";
import type { HandoffService } from "./HandoffService.js";

export interface ProcessTurnResult {
  conversationId: string;
  lead: LeadRecord;
  decision: AgentStructuredResponse;
  replyText: string;
}

const looksLikeMachineOutput = (text: string): boolean => {
  const normalized = text.trim();
  if (!normalized) {
    return true;
  }

  return (
    normalized.startsWith("[") ||
    normalized.startsWith("{") ||
    normalized.includes("update_lead_profile") ||
    normalized.includes("\"parameters\"") ||
    normalized.includes("\"name\"")
  );
};

const buildUserFacingReply = (decision: AgentStructuredResponse, lead: LeadRecord): string => {
  if (!looksLikeMachineOutput(decision.assistantMessage)) {
    return decision.assistantMessage;
  }

  if (decision.shouldHandoff) {
    return "Gracias. Voy a dejar tu caso listo para que una persona del equipo te dé seguimiento.";
  }

  if (decision.missingFields.length > 0) {
    const fieldMap: Record<string, string> = {
      fullName: "tu nombre",
      productInterest: "el producto que te interesa",
      requestedAmount: "el monto que necesitas",
      monthlyIncome: "tu ingreso mensual aproximado",
      employmentStatus: "tu situación laboral",
    };

    const promptFields = decision.missingFields
      .slice(0, 2)
      .map((field) => fieldMap[field] ?? field)
      .join(" y ");

    return `Perfecto. Para continuar, compárteme ${promptFields}.`;
  }

  if (lead.productInterest || lead.requestedAmount || lead.monthlyIncome) {
    return "Perfecto, ya registré esos datos. ¿Quieres que continúe con la calificación o prefieres que te contacte una persona?";
  }

  if (decision.intent === "follow_up") {
    return "Con gusto. Estoy revisando tu seguimiento. ¿Me compartes tu nombre o más contexto para ubicar tu solicitud?";
  }

  if (decision.intent === "information") {
    return "Claro. Te ayudo con la información. ¿Buscas orientación general o una cotización?";
  }

  return "Entendido. Para ayudarte mejor, necesito un poco más de contexto sobre lo que estás buscando.";
};

export class ConversationOrchestrator {
  constructor(
    private readonly logger: FastifyBaseLogger,
    private readonly conversations: ConversationRepository,
    private readonly leads: LeadRepository,
    private readonly events: EventLogRepository,
    private readonly handoffs: HandoffRepository,
    private readonly memoryService: MemoryService,
    private readonly handoffService: HandoffService,
    private readonly agent: LeadQualificationAgent,
  ) {}

  async processInboundTurn(params: {
    channel: Channel;
    contactId: string;
    message: string;
    externalMessageId?: string;
  }): Promise<ProcessTurnResult> {
    const conversation = this.conversations.getOrCreate(params.contactId, params.channel);
    const lead = this.leads.getOrCreate(conversation.id, params.contactId);

    this.conversations.addMessage({
      conversationId: conversation.id,
      role: "user",
      channel: params.channel,
      content: params.message,
      metadata: { externalMessageId: params.externalMessageId ?? null },
    });

    this.events.log({
      conversationId: conversation.id,
      leadId: lead.id,
      eventType: "message.inbound_received",
      payload: {
        channel: params.channel,
        externalMessageId: params.externalMessageId ?? null,
      },
    });

    const recentMessages = this.conversations.listRecentMessages(conversation.id, 8);
    const decision = await this.agent.run({
      conversationId: conversation.id,
      lead,
      memory: conversation.memory,
      recentMessages,
    });

    let updatedLead = this.leads.updateLead(lead.id, {
      fullName: decision.capturedLeadData.fullName ?? lead.fullName,
      productInterest: decision.capturedLeadData.productInterest ?? lead.productInterest,
      requestedAmount: decision.capturedLeadData.requestedAmount ?? lead.requestedAmount,
      monthlyIncome: decision.capturedLeadData.monthlyIncome ?? lead.monthlyIncome,
      employmentStatus: decision.capturedLeadData.employmentStatus ?? lead.employmentStatus,
      qualificationNotes: decision.capturedLeadData.qualificationNotes ?? lead.qualificationNotes,
      intent: decision.intent,
      interestLevel: decision.interestLevel,
      status: decision.leadStatus,
      objection: decision.detectedObjection,
      handoffRequired: decision.shouldHandoff,
    });

    const handoffDecision = this.handoffService.shouldEscalate(updatedLead, decision);
    if (handoffDecision.handoff) {
      updatedLead = this.leads.updateLead(updatedLead.id, {
        handoffRequired: true,
        status: updatedLead.status === "handed_off" ? "handed_off" : "pending_human",
      });

      if (!this.handoffs.findOpenByConversation(conversation.id)) {
        this.handoffs.create({
          conversationId: conversation.id,
          leadId: updatedLead.id,
          reason: handoffDecision.reason,
          priority: updatedLead.interestLevel === "high" ? "high" : "normal",
        });
      }

      this.events.log({
        conversationId: conversation.id,
        leadId: updatedLead.id,
        eventType: "handoff.rule_triggered",
        payload: { reason: handoffDecision.reason },
      });
    }

    const refreshedLead = this.leads.getByConversationId(conversation.id)!;
    const nextMemory = this.memoryService.merge(conversation.memory, refreshedLead, decision);
    this.conversations.updateMemory(conversation.id, nextMemory);
    const replyText = buildUserFacingReply(decision, refreshedLead);

    this.conversations.addMessage({
      conversationId: conversation.id,
      role: "assistant",
      channel: params.channel,
      content: replyText,
      metadata: {
        intent: decision.intent,
        interestLevel: decision.interestLevel,
        shouldHandoff: decision.shouldHandoff || handoffDecision.handoff,
      },
    });

    this.events.log({
      conversationId: conversation.id,
      leadId: refreshedLead.id,
      eventType: "message.assistant_sent",
      payload: {
        intent: decision.intent,
        interestLevel: decision.interestLevel,
        nextBestAction: decision.nextBestAction,
        assistantMessageSanitized: replyText !== decision.assistantMessage,
      },
    });

    this.logger.info(
      {
        conversationId: conversation.id,
        leadId: refreshedLead.id,
        intent: decision.intent,
        interestLevel: decision.interestLevel,
        handoff: decision.shouldHandoff || handoffDecision.handoff,
      },
      "Processed conversational turn",
    );

    return {
      conversationId: conversation.id,
      lead: refreshedLead,
      decision,
      replyText,
    };
  }
}
