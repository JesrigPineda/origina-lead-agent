import { createAgent, toolStrategy } from "langchain";
import type { BaseMessageLike } from "@langchain/core/messages";
import { AgentStructuredResponseSchema, type AgentStructuredResponse } from "../domain/schemas.js";
import type { ConversationMemory, LeadRecord, MessageRecord } from "../domain/types.js";
import { buildSystemPrompt } from "./systemPrompt.js";
import { buildAgentTools } from "./tools.js";
import type { EventLogRepository } from "../repositories/EventLogRepository.js";
import type { CrmRepository } from "../repositories/CrmRepository.js";
import type { HandoffRepository } from "../repositories/HandoffRepository.js";
import type { LeadRepository } from "../repositories/LeadRepository.js";

const toLangChainMessages = (messages: MessageRecord[]): BaseMessageLike[] =>
  messages.map((message) => ({
    role: message.role === "assistant" || message.role === "system" ? message.role : "user",
    content: message.content,
  }));

const getTextFromContent = (content: unknown): string => {
  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === "string") {
          return item;
        }

        if (item && typeof item === "object" && "text" in item && typeof item.text === "string") {
          return item.text;
        }

        return "";
      })
      .join("\n")
      .trim();
  }

  return "";
};

export class LeadQualificationAgent {
  constructor(
    private readonly model: unknown,
    private readonly leadRepository: LeadRepository,
    private readonly crmRepository: CrmRepository,
    private readonly handoffRepository: HandoffRepository,
    private readonly eventLogRepository: EventLogRepository,
  ) {}

  private async fallbackStructuredResponse(params: {
    lead: LeadRecord;
    memory: ConversationMemory;
    recentMessages: MessageRecord[];
    agentText: string;
  }): Promise<AgentStructuredResponse> {
    const structuredModel = (this.model as {
      withStructuredOutput?: (schema: typeof AgentStructuredResponseSchema) => {
        invoke: (input: string) => Promise<unknown>;
      };
    }).withStructuredOutput?.(AgentStructuredResponseSchema);

    if (!structuredModel) {
      throw new Error("Model does not support withStructuredOutput fallback");
    }

    const prompt = `
Convert the following agent turn into a valid object that strictly matches the requested schema.

Conversation memory summary:
${params.memory.summary}

Lead snapshot:
${JSON.stringify(
      {
        productInterest: params.lead.productInterest,
        requestedAmount: params.lead.requestedAmount,
        monthlyIncome: params.lead.monthlyIncome,
        employmentStatus: params.lead.employmentStatus,
        intent: params.lead.intent,
        interestLevel: params.lead.interestLevel,
        status: params.lead.status,
        objection: params.lead.objection,
        handoffRequired: params.lead.handoffRequired,
      },
      null,
      2,
    )}

Recent messages:
${params.recentMessages.map((message) => `${message.role}: ${message.content}`).join("\n")}

Latest assistant reply:
${params.agentText}

Rules:
- Preserve the exact assistant reply in assistantMessage unless it is empty.
- Infer intent, objection, handoff, status, nextBestAction, missingFields, and summaryDelta from the full context.
- Return only structured data.
`.trim();

    const fallbackResult = await structuredModel.invoke(prompt);
    return AgentStructuredResponseSchema.parse(fallbackResult);
  }

  async run(params: {
    conversationId: string;
    lead: LeadRecord;
    memory: ConversationMemory;
    recentMessages: MessageRecord[];
  }): Promise<AgentStructuredResponse> {
    const tools = buildAgentTools({
      lead: params.lead,
      leadRepository: this.leadRepository,
      crmRepository: this.crmRepository,
      handoffRepository: this.handoffRepository,
      eventLogRepository: this.eventLogRepository,
      conversationId: params.conversationId,
    });

    const agent = createAgent({
      model: this.model as never,
      tools,
      systemPrompt: buildSystemPrompt({
        conversationSummary: params.memory.summary,
        knownFacts: params.memory.knownFacts,
        openQuestions: params.memory.openQuestions,
        leadSnapshot: {
          id: params.lead.id,
          status: params.lead.status,
          intent: params.lead.intent,
          interestLevel: params.lead.interestLevel,
          productInterest: params.lead.productInterest,
          requestedAmount: params.lead.requestedAmount,
          monthlyIncome: params.lead.monthlyIncome,
          employmentStatus: params.lead.employmentStatus,
          handoffRequired: params.lead.handoffRequired,
        },
      }),
      responseFormat: toolStrategy(AgentStructuredResponseSchema),
    });

    const result = await agent.invoke({
      messages: toLangChainMessages(params.recentMessages),
    });

    const rawStructured =
      result && typeof result === "object" && "structuredResponse" in result ? result.structuredResponse : undefined;

    let structured: AgentStructuredResponse;

    if (rawStructured) {
      structured = AgentStructuredResponseSchema.parse(rawStructured);
    } else {
      const messages =
        result && typeof result === "object" && "messages" in result && Array.isArray(result.messages)
          ? result.messages
          : [];
      const lastMessage = messages[messages.length - 1];
      const agentText =
        lastMessage && typeof lastMessage === "object" && "content" in lastMessage
          ? getTextFromContent(lastMessage.content)
          : "";

      this.eventLogRepository.log({
        conversationId: params.conversationId,
        leadId: params.lead.id,
        eventType: "agent.structured_response_missing",
        payload: {
          fallback: "withStructuredOutput",
          agentTextPreview: agentText.slice(0, 220),
        },
      });

      structured = await this.fallbackStructuredResponse({
        lead: params.lead,
        memory: params.memory,
        recentMessages: params.recentMessages,
        agentText,
      });
    }

    this.eventLogRepository.log({
      conversationId: params.conversationId,
      leadId: params.lead.id,
      eventType: "agent.structured_response",
      payload: structured,
    });

    return structured;
  }
}
