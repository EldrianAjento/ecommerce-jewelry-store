import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const safeNext = sanitizeRedirectPath(searchParams.get("next"), "/account");

  if (!isSupabaseClientEnvConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=auth_unavailable`);
  }

  if (code) {
    try {
      const supabase = await createServerSupabaseClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
    } catch {
      // Fall through to generic login error redirect
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
