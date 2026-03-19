import { describe, expect, it } from "vitest";
import { HandoffService } from "../src/services/HandoffService.js";
import type { AgentStructuredResponse } from "../src/domain/schemas.js";
import type { LeadRecord } from "../src/domain/types.js";

const baseLead: LeadRecord = {
  id: "lead-1",
  conversationId: "conv-1",
  contactId: "contact-1",
  fullName: null,
  phone: null,
  productInterest: "personal_loan",
  requestedAmount: 120000,
  monthlyIncome: 45000,
  employmentStatus: "full_time",
  intent: "quote",
  interestLevel: "high",
  status: "qualified",
  objection: "none",
  handoffRequired: false,
  qualificationNotes: null,
  crmRecordId: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const baseDecision: AgentStructuredResponse = {
  assistantMessage: "Te ayudo con eso.",
  intent: "quote",
  interestLevel: "high",
  leadStatus: "qualified",
  detectedObjection: "none",
  shouldHandoff: false,
  handoffReason: "",
  summaryDelta: "Lead is qualified.",
  nextBestAction: "Create handoff.",
  missingFields: [],
  capturedLeadData: {},
};

describe("HandoffService", () => {
  it("escalates high-intent leads ready for follow-up", () => {
    const service = new HandoffService();
    const result = service.shouldEscalate(baseLead, baseDecision);

    expect(result.handoff).toBe(true);
    expect(result.reason).toContain("High-intent");
  });

  it("escalates when privacy concern is present", () => {
    const service = new HandoffService();
    const result = service.shouldEscalate(
      { ...baseLead, objection: "privacy_concern" },
      { ...baseDecision, detectedObjection: "privacy_concern" },
    );

    expect(result.handoff).toBe(true);
    expect(result.reason).toContain("privacy");
  });
});
