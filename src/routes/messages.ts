import type { FastifyInstance } from "fastify";
import { InboundMessageSchema, VoiceSimulationSchema, WhatsappWebhookSchema } from "../domain/schemas.js";

export const registerMessageRoutes = async (app: FastifyInstance) => {
  app.post("/api/messages", async (request, reply) => {
    const body = InboundMessageSchema.parse(request.body);
    const result = await app.container.orchestrator.processInboundTurn({
      channel: body.channel,
      contactId: body.contactId,
      message: body.message,
      externalMessageId: body.externalMessageId,
    });

    return reply.send({
      conversationId: result.conversationId,
      lead: result.lead,
      response: result.decision,
    });
  });

  app.post("/webhooks/whatsapp/inbound", async (request, reply) => {
    const body = WhatsappWebhookSchema.parse(request.body);
    const result = await app.container.orchestrator.processInboundTurn({
      channel: "whatsapp_mock",
      contactId: body.from,
      message: body.text,
      externalMessageId: body.messageId,
    });

    return reply.send({
      provider: "whatsapp_mock",
      inboundAccepted: true,
      outboundMessage: {
        to: body.from,
        text: result.replyText,
      },
      decision: result.decision,
      lead: result.lead,
      conversationId: result.conversationId,
    });
  });

  app.post("/api/voice/simulate-turn", async (request, reply) => {
    const body = VoiceSimulationSchema.parse(request.body);
    const result = await app.container.voiceSimulation.simulateTurn(body);
    return reply.send(result);
  });
};
