import { config as loadEnv } from "dotenv";
import { z } from "zod";

loadEnv();

const EnvSchema = z.object({
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DB_PATH: z.string().default("./data/app.db"),
  LLM_PROVIDER: z.enum(["ollama", "openai"]).default("ollama"),
  LLM_MODEL: z.string().default("qwen2.5:7b-instruct"),
  LLM_BASE_URL: z.string().default("http://127.0.0.1:11434"),
  LLM_TEMPERATURE: z.coerce.number().default(0.2),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_BASE_URL: z.string().optional(),
  VOICE_STT_PROVIDER: z.enum(["mock"]).default("mock"),
  VOICE_TTS_PROVIDER: z.enum(["mock"]).default("mock"),
});

export type Env = z.infer<typeof EnvSchema>;

export const env = EnvSchema.parse(process.env);
