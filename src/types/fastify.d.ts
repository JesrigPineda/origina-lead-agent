import "fastify";
import type { AppContainer } from "../app.js";

declare module "fastify" {
  interface FastifyInstance {
    container: AppContainer;
  }
}
