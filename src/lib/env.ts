import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1).optional(),
  DIRECT_URL: z.string().min(1).optional(),
  AUTH_SECRET: z.string().min(16).optional(),
  AUTH_GITHUB_ID: z.string().optional(),
  AUTH_GITHUB_SECRET: z.string().optional(),
  GITHUB_ALLOWED_USER_ID: z.string().optional(),
  LINE_CHANNEL_SECRET: z.string().optional(),
  LINE_CHANNEL_ACCESS_TOKEN: z.string().optional(),
  LINE_ALLOWED_USER_ID: z.string().optional(),
  POSTBACK_HMAC_SECRET: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  PARSER_CONFIDENCE_THRESHOLD: z.coerce.number().min(0).max(1).default(0.9),
});

export const env = serverEnvSchema.parse(process.env);

export function requireEnv<K extends keyof typeof env>(key: K): NonNullable<(typeof env)[K]> {
  const value = env[key];
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value as NonNullable<(typeof env)[K]>;
}
