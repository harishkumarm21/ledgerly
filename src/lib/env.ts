import "server-only";
import { z } from "zod";

// Describe every server env var once; the app crashes at startup with a clear message if one is wrong
const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  APP_URL: z.url(),                         // must be a real URL
  RESEND_API_KEY: z.string().optional(),    // optional: dev fallback prints emails
  EMAIL_FROM: z.string().optional(),
  CRON_SECRET: z.string().min(16).optional(), // protects /api/cron/* (set on Vercel)
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:", z.flattenError(parsed.error).fieldErrors);
  throw new Error("Invalid environment variables. Check your .env file");
}

export const env = parsed.data;             // typed: env.APP_URL is a string, never undefined