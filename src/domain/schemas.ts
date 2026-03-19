import { z } from "zod";

export const InboundMessageSchema = z.object({
  channel: z.enum(["whatsapp_mock", "voice_mock", "api"]).default("api"),
  contactId: z.string().min(3),
  message: z.string().min(1),
  externalMessageId: z.string().optional(),
  timestamp: z.string().optional(),
});

export const WhatsappWebhookSchema = z.object({
  from: z.string().min(3),
  messageId: z.string().optional(),
  text: z.string().min(1),
  timestamp: z.string().optional(),
});

export const VoiceSimulationSchema = z.object({
  contactId: z.string().min(3),
  transcript: z.string().min(1),
  audioCodec: z.string().default("text/mock"),
});

export const UpdateLeadToolSchema = z.object({
  fullName: z.string().optional(),
  productInterest: z.string().optional(),
  requestedAmount: z.number().nonnegative().optional(),
  monthlyIncome: z.number().nonnegative().optional(),
  employmentStatus: z.string().optional(),
  intent: z.enum(["information", "quote", "follow_up", "objection", "unknown"]).optional(),
  interestLevel: z.enum(["low", "medium", "high"]).optional(),
  qualificationNotes: z.string().optional(),
  objection: z
    .enum([
      "rate_too_high",
      "not_ready",
      "comparing_options",
      "privacy_concern",
      "no_time",
      "already_working_with_human",
      "none",
    ])
    .optional(),
});

export const SyncCrmToolSchema = z.object({
  reason: z.string().min(3),
});

export const HandoffToolSchema = z.object({
  reason: z.string().min(3),
  priority: z.enum(["normal", "high"]).default("normal"),
});

export const ConversationNoteToolSchema = z.object({
  note: z.string().min(3),
});

export const AgentStructuredResponseSchema = z.object({
  assistantMessage: z.string().min(1),
  intent: z.enum(["information", "quote", "follow_up", "objection", "unknown"]),
  interestLevel: z.enum(["low", "medium", "high"]),
  leadStatus: z.enum([
    "new",
    "contacted",
    "qualifying",
    "qualified",
    "nurturing",
    "pending_human",
    "handed_off",
    "closed_lost",
  ]),
  detectedObjection: z
    .enum([
      "rate_too_high",
      "not_ready",
      "comparing_options",
      "privacy_concern",
      "no_time",
      "already_working_with_human",
      "none",
    ])
    .default("none"),
  shouldHandoff: z.boolean(),
  handoffReason: z.string().default(""),
  summaryDelta: z.string().min(1),
  nextBestAction: z.string().min(1),
  missingFields: z.array(z.string()).default([]),
  capturedLeadData: z
    .object({
      fullName: z.string().optional(),
      productInterest: z.string().optional(),
      requestedAmount: z.number().nonnegative().optional(),
      monthlyIncome: z.number().nonnegative().optional(),
      employmentStatus: z.string().optional(),
      qualificationNotes: z.string().optional(),
    })
    .default({}),
});

export type AgentStructuredResponse = z.infer<typeof AgentStructuredResponseSchema>;
