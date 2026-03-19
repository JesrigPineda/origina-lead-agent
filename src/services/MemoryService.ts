import type { AgentStructuredResponse } from "../domain/schemas.js";
import type { ConversationMemory, LeadRecord } from "../domain/types.js";

export class MemoryService {
  merge(current: ConversationMemory, lead: LeadRecord, response: AgentStructuredResponse): ConversationMemory {
    const knownFacts: Record<string, string> = { ...current.knownFacts };

    if (lead.fullName) {
      knownFacts.fullName = lead.fullName;
    }
    if (lead.productInterest) {
      knownFacts.productInterest = lead.productInterest;
    }
    if (lead.monthlyIncome !== null) {
      knownFacts.monthlyIncome = `${lead.monthlyIncome}`;
    }
    if (lead.requestedAmount !== null) {
      knownFacts.requestedAmount = `${lead.requestedAmount}`;
    }
    if (lead.employmentStatus) {
      knownFacts.employmentStatus = lead.employmentStatus;
    }

    return {
      summary: response.summaryDelta,
      knownFacts,
      openQuestions: response.missingFields,
      lastIntent: response.intent,
      lastInterestLevel: response.interestLevel,
      lastObjection: response.detectedObjection,
      needsHuman: response.shouldHandoff,
    };
  }
}
