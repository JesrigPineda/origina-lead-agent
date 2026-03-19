export type Channel = "whatsapp_mock" | "voice_mock" | "api";
export type MessageRole = "system" | "user" | "assistant" | "tool";
export type LeadStatus =
  | "new"
  | "contacted"
  | "qualifying"
  | "qualified"
  | "nurturing"
  | "pending_human"
  | "handed_off"
  | "closed_lost";
export type LeadIntent = "information" | "quote" | "follow_up" | "objection" | "unknown";
export type InterestLevel = "low" | "medium" | "high";
export type ObjectionType =
  | "rate_too_high"
  | "not_ready"
  | "comparing_options"
  | "privacy_concern"
  | "no_time"
  | "already_working_with_human"
  | "none";

export interface ConversationMemory {
  summary: string;
  knownFacts: Record<string, string>;
  openQuestions: string[];
  lastIntent: LeadIntent;
  lastInterestLevel: InterestLevel;
  lastObjection: ObjectionType;
  needsHuman: boolean;
}

export interface ConversationRecord {
  id: string;
  channel: Channel;
  contactId: string;
  status: string;
  memory: ConversationMemory;
  createdAt: string;
  updatedAt: string;
}

export interface LeadRecord {
  id: string;
  conversationId: string;
  contactId: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  role: MessageRole;
  channel: Channel;
  content: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface EventLogRecord {
  id: string;
  conversationId: string | null;
  leadId: string | null;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}
