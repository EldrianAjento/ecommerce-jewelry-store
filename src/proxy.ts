import type { NextRequest } from "next/server";
import { updateSupabaseSession } from "@/lib/supabase/session";

/**
 * Next.js 16 request proxy handling Supabase SSR session refresh and
 * fail-closed route protection for `/account/*` and `/admin/*`.
 */
export async function proxy(request: NextRequest) {
  return updateSupabaseSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static files, image optimization, icons,
     * and machine/public API routes that do not use Supabase user cookies.
     */
    "/((?!_next/static|_next/image|favicon.ico|api/webhooks/|api/cron/|api/health|api/contact|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
