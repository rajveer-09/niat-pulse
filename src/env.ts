// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { z } from "zod";

/**
 * Server-side environment, validated with zod on first use (not at import time, so `next build`
 * and tooling don't need secrets). Never import this from a Client Component.
 *
 * Error messages name the missing variable but never print its value.
 */
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** Neon pooled connection: used by the running app. */
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "must be a postgres:// connection string"),
  /** Neon direct connection: used by migrations (drizzle-kit). Optional at runtime. */
  DATABASE_URL_UNPOOLED: z
    .string()
    .regex(/^postgres(ql)?:\/\//, "must be a postgres:// connection string")
    .optional(),
  /** Signs sign-in codes and session tokens (§13.2). */
  AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
  /** Resend API key for sign-in emails. Empty in development: codes print to the server console. */
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  /** The private sign-in link is /s/<this> (server/auth/signin-path.ts); /signin is then hidden. */
  SIGNIN_PATH: z
    .string()
    // Checked in server/auth/signin-path.ts: a bad value closes sign-in rather than the whole app
    .optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (!cached) {
    const parsed = serverEnvSchema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(
        `Invalid server environment variables (see .env.example):\n${z.prettifyError(parsed.error)}`,
      );
    }
    cached = parsed.data;
  }
  return cached;
}
