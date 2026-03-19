import { describe, expect, it } from "vitest";
import { MemoryService } from "../src/services/MemoryService.js";
import type { ConversationMemory, LeadRecord } from "../src/domain/types.js";
import type { AgentStructuredResponse } from "../src/domain/schemas.js";

describe("MemoryService", () => {
  it("merges lead facts and the agent decision into conversation memory", () => {
    const service = new MemoryService();

    const current: ConversationMemory = {
      summary: "Initial summary",
      knownFacts: {},
      openQuestions: ["Requested amount"],
      lastIntent: "unknown",
      lastInterestLevel: "low",
      lastObjection: "none",
      needsHuman: false,
    };

    const lead: LeadRecord = {
      id: "lead-1",
      conversationId: "conv-1",
      contactId: "5215550000000",
      fullName: "Ana Perez",
      phone: "5215550000000",
      productInterest: "personal_loan",
      requestedAmount: 80000,
      monthlyIncome: 32000,
      employmentStatus: "full_time",
      intent: "quote",
      interestLevel: "high",
      status: "qualified",
      objection: "none",
      handoffRequired: false,
      qualificationNotes: "Wants a fast quote",
      crmRecordId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const response: AgentStructuredResponse = {
      assistantMessage: "Perfecto, ya tengo el contexto principal.",
      intent: "quote",
      interestLevel: "high",
      leadStatus: "qualified",
      detectedObjection: "none",
      shouldHandoff: true,
      handoffReason: "Lead ready for sales",
      summaryDelta: "Lead asked for a personal loan quote and provided income and amount.",
      nextBestAction: "Sync CRM and hand off to sales.",
      missingFields: [],
      capturedLeadData: {
        productInterest: "personal_loan",
        requestedAmount: 80000,
        monthlyIncome: 32000,
        employmentStatus: "full_time",
      },
    };

    const result = service.merge(current, lead, response);

    expect(result.summary).toContain("personal loan");
    expect(result.knownFacts.fullName).toBe("Ana Perez");
    expect(result.lastInterestLevel).toBe("high");
    expect(result.needsHuman).toBe(true);
  });
});
