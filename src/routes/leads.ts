import type { FastifyInstance } from "fastify";

export const registerLeadRoutes = async (app: FastifyInstance) => {
  app.get("/api/leads", async () => ({
    items: app.container.leads.listAll(),
  }));

  app.get("/api/crm/records", async () => ({
    items: app.container.crm.listAll(),
  }));

  app.get("/api/handoffs", async () => ({
    items: app.container.handoffs.listOpen(),
  }));
};
