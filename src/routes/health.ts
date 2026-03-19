import type { FastifyInstance } from "fastify";

export const registerHealthRoutes = async (app: FastifyInstance) => {
  app.get("/health", async () => ({
    status: "ok",
    service: "origina-lead-agent",
    timestamp: new Date().toISOString(),
  }));
};
