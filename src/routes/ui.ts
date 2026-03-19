import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { FastifyInstance } from "fastify";
import { env } from "../config/env.js";

const publicFile = (name: string) => resolve(process.cwd(), "public", name);

export const registerUiRoutes = async (app: FastifyInstance) => {
  app.get("/api/demo/config", async () => ({
    llmProvider: env.LLM_PROVIDER,
    llmModel: env.LLM_MODEL,
    voiceInputMode: "browser_web_speech",
    voiceOutputMode: "browser_speech_synthesis",
  }));

  app.get("/", async (_request, reply) => {
    const html = await readFile(publicFile("index.html"), "utf8");
    return reply.type("text/html; charset=utf-8").send(html);
  });

  app.get("/app.js", async (_request, reply) => {
    const js = await readFile(publicFile("app.js"), "utf8");
    return reply.type("application/javascript; charset=utf-8").send(js);
  });

  app.get("/styles.css", async (_request, reply) => {
    const css = await readFile(publicFile("styles.css"), "utf8");
    return reply.type("text/css; charset=utf-8").send(css);
  });
};
