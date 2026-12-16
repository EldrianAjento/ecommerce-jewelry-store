import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getClientEnv, isSupabaseClientEnvConfigured } from "@/lib/env";
import type { Database } from "@/types/database.types";

const PROTECTED_PATH_PREFIXES = ["/account", "/admin"] as const;

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * Refreshes Supabase SSR auth cookies on each matched request and enforces
 * fail-closed access checks on protected routes (`/account`, `/admin`).
 */
export async function updateSupabaseSession(
  request: NextRequest
): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (!isSupabaseClientEnvConfigured()) {
    if (process.env.NODE_ENV === "production" || isProtectedPath(pathname)) {
      return NextResponse.json(
        {
          error:
            "Authentication service is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
        },
        { status: 503 }
      );
    }

    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } =
    getClientEnv();

  const supabase = createServerClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // Call `getUser()` immediately after client initialization so SSR tokens stay synchronized.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");

  if (!user && isProtectedPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Layer 1 Admin Guard: prevent authenticated non-admin customers from entering `/admin/*`
  if (user && isAdminPath) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const role = (profile as { role?: unknown } | null)?.role;
    if (role !== "admin") {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = "/";
      homeUrl.search = "";
      return NextResponse.redirect(homeUrl);
    }
  }

  return supabaseResponse;
}
