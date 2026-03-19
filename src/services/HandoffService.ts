import type { AgentStructuredResponse } from "../domain/schemas.js";
import type { LeadRecord } from "../domain/types.js";

export class HandoffService {
  shouldEscalate(lead: LeadRecord, response: AgentStructuredResponse): { handoff: boolean; reason: string } {
    if (response.shouldHandoff && response.handoffReason.trim().length > 0) {
      return { handoff: true, reason: response.handoffReason.trim() };
    }

    if (lead.objection === "privacy_concern") {
      return { handoff: true, reason: "User raised a privacy concern and requested human reassurance." };
    }

    if (lead.interestLevel === "high" && lead.requestedAmount !== null && lead.monthlyIncome !== null) {
      return { handoff: true, reason: "High-intent lead is ready for human sales follow-up." };
    }

    return { handoff: false, reason: "" };
  }
}
