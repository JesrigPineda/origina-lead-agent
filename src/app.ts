import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import { env } from "./config/env.js";
import { createDb } from "./db/client.js";
import { ConversationRepository } from "./repositories/ConversationRepository.js";
import { LeadRepository } from "./repositories/LeadRepository.js";
import { EventLogRepository } from "./repositories/EventLogRepository.js";
import { CrmRepository } from "./repositories/CrmRepository.js";
import { HandoffRepository } from "./repositories/HandoffRepository.js";
import { MemoryService } from "./services/MemoryService.js";
import { HandoffService } from "./services/HandoffService.js";
import { createChatModel } from "./providers/llm/createChatModel.js";
import { LeadQualificationAgent } from "./agent/LeadQualificationAgent.js";
import { ConversationOrchestrator } from "./services/ConversationOrchestrator.js";
import { MockSttProvider } from "./providers/voice/stt.js";
import { MockTtsProvider } from "./providers/voice/tts.js";
import { VoiceSimulationService } from "./services/VoiceSimulationService.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerMessageRoutes } from "./routes/messages.js";
import { registerLeadRoutes } from "./routes/leads.js";
import { registerConversationRoutes } from "./routes/conversations.js";
import { registerUiRoutes } from "./routes/ui.js";

export interface AppContainer {
  db: ReturnType<typeof createDb>;
  conversations: ConversationRepository;
  leads: LeadRepository;
  events: EventLogRepository;
  crm: CrmRepository;
  handoffs: HandoffRepository;
  orchestrator: ConversationOrchestrator;
  voiceSimulation: VoiceSimulationService;
}

export const buildApp = async (): Promise<FastifyInstance> => {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      transport:
        process.env.NODE_ENV === "production"
          ? undefined
          : {
              target: "pino-pretty",
              options: { translateTime: "SYS:standard" },
            },
    },
  });

  await app.register(cors, { origin: true });

  const db = createDb(env);
  const conversations = new ConversationRepository(db);
  const leads = new LeadRepository(db);
  const events = new EventLogRepository(db);
  const crm = new CrmRepository(db);
  const handoffs = new HandoffRepository(db);
  const memoryService = new MemoryService();
  const handoffService = new HandoffService();
  const model = createChatModel(env);
  const agent = new LeadQualificationAgent(model, leads, crm, handoffs, events);
  const orchestrator = new ConversationOrchestrator(
    app.log,
    conversations,
    leads,
    events,
    handoffs,
    memoryService,
    handoffService,
    agent,
  );
  const voiceSimulation = new VoiceSimulationService(new MockSttProvider(), new MockTtsProvider(), orchestrator);

  app.decorate("container", {
    db,
    conversations,
    leads,
    events,
    crm,
    handoffs,
    orchestrator,
    voiceSimulation,
  } satisfies AppContainer);

  await registerHealthRoutes(app);
  await registerUiRoutes(app);
  await registerMessageRoutes(app);
  await registerLeadRoutes(app);
  await registerConversationRoutes(app);

  return app;
};
