import { ChatOllama } from "@langchain/ollama";
import { ChatOpenAI } from "@langchain/openai";
import type { Env } from "../../config/env.js";

export const createChatModel = (env: Env) => {
  if (env.LLM_PROVIDER === "openai") {
    if (!env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is required when LLM_PROVIDER=openai");
    }

    return new ChatOpenAI({
      apiKey: env.OPENAI_API_KEY,
      model: env.LLM_MODEL,
      temperature: env.LLM_TEMPERATURE,
      configuration: env.OPENAI_BASE_URL ? { baseURL: env.OPENAI_BASE_URL } : undefined,
    });
  }

  return new ChatOllama({
    baseUrl: env.LLM_BASE_URL,
    model: env.LLM_MODEL,
    temperature: env.LLM_TEMPERATURE,
  });
};
