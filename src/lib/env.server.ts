import "server-only";
import { z } from "zod";

const optionalNonEmpty = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().min(1).optional()
);

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SUPABASE_SERVICE_ROLE_KEY: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().min(20, "SUPABASE_SERVICE_ROLE_KEY must be a valid key").optional()
  ),
  PAYMONGO_MODE: z.enum(["test", "live"]).default("test"),
  PAYMONGO_SECRET_KEY: optionalNonEmpty,
  PAYMONGO_WEBHOOK_SECRET: optionalNonEmpty,
  UPSTASH_REDIS_REST_URL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().url().optional()
  ),
  UPSTASH_REDIS_REST_TOKEN: optionalNonEmpty,
  CRON_SECRET: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().min(32, "CRON_SECRET must be at least 32 characters").optional()
  ),
  RESEND_API_KEY: optionalNonEmpty,
  CONCIERGE_EMAIL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().email("CONCIERGE_EMAIL must be a valid email address").optional()
  ),
  EMAIL_FROM_ADDRESS: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z
      .string()
      .refine(
        (val) =>
          /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(val) ||
          /^[^<>\r\n]+<[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>$/.test(val),
        "EMAIL_FROM_ADDRESS must be a valid email or 'Name <email@domain.com>'"
      )
      .optional()
  ),
  ORDER_TRACKING_HMAC_SECRET: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().min(32).optional()
  ),
}).superRefine((data, ctx) => {
  if (data.PAYMONGO_SECRET_KEY) {
    if (
      data.PAYMONGO_MODE === "live" &&
      data.PAYMONGO_SECRET_KEY.startsWith("sk_test_")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["PAYMONGO_MODE"],
        message:
          "PAYMONGO_MODE is 'live' but PAYMONGO_SECRET_KEY is a test-mode key (sk_test_).",
      });
    }
    if (
      data.PAYMONGO_MODE === "test" &&
      data.PAYMONGO_SECRET_KEY.startsWith("sk_live_")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["PAYMONGO_MODE"],
        message:
          "PAYMONGO_MODE is 'test' but PAYMONGO_SECRET_KEY is a live-mode key (sk_live_).",
      });
    }
  }
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedServerEnv: ServerEnv | null = null;

function formatZodIssues(issues: z.ZodIssue[]): string {
  return issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
}

/**
 * Validates and returns server-only environment configuration.
 * Protected by `import "server-only"` so it can never be imported into client bundles.
 */
export function getServerEnv(): ServerEnv {
  if (cachedServerEnv) {
    return cachedServerEnv;
  }

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      `Invalid server environment configuration: ${formatZodIssues(parsed.error.issues)}`
    );
  }

  cachedServerEnv = parsed.data;
  return cachedServerEnv;
}

/**
 * Strict getter for privileged Supabase service-role credentials.
 * Throws immediately when missing so privileged operations fail closed.
 */
export function requireSupabaseServiceRoleKey(): string {
  const { SUPABASE_SERVICE_ROLE_KEY } = getServerEnv();
  if (!SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required for privileged server operations."
    );
  }
  return SUPABASE_SERVICE_ROLE_KEY;
}
