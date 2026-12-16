import { z } from "zod";

const supabaseClientEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string()
    .url("NEXT_PUBLIC_SUPABASE_URL must be a valid Supabase project URL"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .min(20, "NEXT_PUBLIC_SUPABASE_ANON_KEY is required"),
});

const clientEnvSchema = supabaseClientEnvSchema.extend({
  NEXT_PUBLIC_APP_URL: z
    .string()
    .url("NEXT_PUBLIC_APP_URL must be a valid URL")
    .default("http://localhost:3000")
    .transform((url) => url.replace(/\/+$/, "")),
  NEXT_PUBLIC_MEDIAPIPE_WASM_URL: z
    .string()
    .url("NEXT_PUBLIC_MEDIAPIPE_WASM_URL must be a valid URL")
    .optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().url().optional(),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

function formatZodIssues(issues: z.ZodIssue[]): string {
  return issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
}

/**
 * Returns raw NEXT_PUBLIC_* environment values statically referenced so
 * Next.js can inline them safely in client bundles.
 */
function readRawClientEnv(): Record<string, string | undefined> {
  return {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || undefined,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    NEXT_PUBLIC_MEDIAPIPE_WASM_URL:
      process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_URL || undefined,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN || undefined,
  };
}

let cachedClientEnv: ClientEnv | null = null;

/**
 * Strictly validates and returns browser-safe public environment variables.
 * Throws a descriptive error if required Supabase public variables are missing or invalid.
 */
export function getClientEnv(): ClientEnv {
  if (cachedClientEnv) {
    return cachedClientEnv;
  }

  const parsed = clientEnvSchema.safeParse(readRawClientEnv());
  if (!parsed.success) {
    throw new Error(
      `Invalid client environment configuration: ${formatZodIssues(parsed.error.issues)}`
    );
  }

  cachedClientEnv = parsed.data;
  return cachedClientEnv;
}

/**
 * Non-throwing check scoped strictly to Supabase URL + Anon Key so optional
 * telemetry or CDN vars never misreport Supabase as unconfigured.
 */
export function isSupabaseClientEnvConfigured(): boolean {
  const raw = readRawClientEnv();
  return supabaseClientEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: raw.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: raw.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  }).success;
}
