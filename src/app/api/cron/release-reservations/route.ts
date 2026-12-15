import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env.server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorizedCron(request: NextRequest, secret: string): boolean {
  const header = request.headers.get("authorization");
  if (!header || !header.startsWith("Bearer ")) return false;
  const provided = header.slice("Bearer ".length);
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Releases expired pending checkout stock reservations (> 20 minutes).
 * Invoked every 5 minutes by Vercel Cron (`vercel.json`).
 */
export async function GET(request: NextRequest) {
  const { CRON_SECRET } = getServerEnv();
  if (!CRON_SECRET) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 503 }
    );
  }

  if (!isAuthorizedCron(request, CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminSupabaseClient();
  const { data, error } = await admin.rpc("release_expired_reservations");

  if (error) {
    return NextResponse.json(
      { error: "Failed to release expired reservations." },
      { status: 500 }
    );
  }

  return NextResponse.json({ releasedOrders: data ?? 0 }, { status: 200 });
}
