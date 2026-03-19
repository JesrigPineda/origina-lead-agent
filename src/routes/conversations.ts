import type { FastifyInstance } from "fastify";

export const registerConversationRoutes = async (app: FastifyInstance) => {
  app.get("/api/conversations/:conversationId", async (request, reply) => {
    const params = request.params as { conversationId: string };
    const data = app.container.conversations.getConversationTimeline(params.conversationId);

    if (!data.conversation) {
      return reply.status(404).send({ message: "Conversation not found" });
    }

    return {
      ...data,
      events: app.container.events.listByConversation(params.conversationId),
    };
  });
};
