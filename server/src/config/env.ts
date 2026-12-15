import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/aetherfuel'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('aetherfuel_dev_access_secret_key_9f8e7d6c5b4a'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('aetherfuel_dev_refresh_secret_key_1a2b3c4d5e6f'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  USE_MEMORY_DB: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
