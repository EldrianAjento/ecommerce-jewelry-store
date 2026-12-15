import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getClientEnv } from "@/lib/env";
import type { Database } from "@/types/database.types";

/**
 * Creates a cookie-bound Supabase client for Server Components, Server Actions,
 * and Route Handlers. Enforces PostgreSQL RLS under the signed-in user's JWT.
 */
export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } =
    getClientEnv();

  return createServerClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // `setAll` throws when invoked from a Server Component render.
            // Session cookie writes are persisted by the request proxy/middleware.
          }
        },
      },
    }
  );
}

/**
 * Verifies the active session against Supabase Auth on the server.
 * Always use `getUser()` instead of `getSession()` for server-side authorization.
 */
export async function getVerifiedUser() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    return null;
  }

  return user;
}
