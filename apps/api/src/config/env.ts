import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().trim().min(1, 'DATABASE_URL is required'),
  REDIS_URL: z.string().trim().min(1, 'REDIS_URL is required'),
  QUEUE_DRIVER: z.enum(['bullmq', 'inline']).default('bullmq'),
  CORS_ORIGINS: z
    .string()
    .trim()
    .min(1, 'CORS_ORIGINS is required')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    )
    .refine((origins) => origins.length > 0, 'CORS_ORIGINS must include at least one origin'),
  COMMISSION_PERCENT: z.coerce.number().min(0).max(100).default(10),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  SMTP_HOST: z.string().trim().min(1).default('localhost'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_USER: z.string().trim().default(''),
  SMTP_PASS: z.string().trim().default(''),
  SMTP_FROM: z.string().trim().min(1).default('Green Harvest <no-reply@greenharvest.local>'),
  CONTACT_TO_EMAIL: z
    .string()
    .trim()
    .email('CONTACT_TO_EMAIL must be a valid email address')
    .default('support@greenharvest.local'),
  JWT_ACCESS_SECRET: z.string().trim().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z
    .string()
    .trim()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  DEMO_MODE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  DEMO_OTP: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'DEMO_OTP must be a 6-digit numeric code')
    .default('123456'),
  CLOUDINARY_CLOUD_NAME: z.string().trim().default(''),
  CLOUDINARY_API_KEY: z.string().trim().default(''),
  CLOUDINARY_API_SECRET: z.string().trim().default(''),
  CLOUDINARY_FOLDER: z.string().trim().min(1).default('green-harvest/products'),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(rawEnv: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => {
        const key = issue.path.length > 0 ? issue.path.join('.') : 'ENV';
        return `  - ${key}: ${issue.message}`;
      })
      .join('\n');

    console.error(`Startup failed — invalid or missing environment variables:\n${details}`);
    process.exit(1);
  }

  return result.data;
}

export const env: Env = loadEnv(process.env);
