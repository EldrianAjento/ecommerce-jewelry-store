import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getClientEnv } from "@/lib/env";
import { requireSupabaseServiceRoleKey } from "@/lib/env.server";
import type { Database } from "@/types/database.types";

/**
 * Creates a privileged Supabase client using `SUPABASE_SERVICE_ROLE_KEY`.
 * Strictly server-only — use exclusively for atomic transactional RPCs,
 * verified PayMongo webhooks, and scheduled maintenance jobs.
 */
export function createAdminSupabaseClient() {
  const { NEXT_PUBLIC_SUPABASE_URL } = getClientEnv();
  const serviceRoleKey = requireSupabaseServiceRoleKey();

  return createClient<Database>(NEXT_PUBLIC_SUPABASE_URL, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
