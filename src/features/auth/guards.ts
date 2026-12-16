import "server-only";
import { redirect } from "next/navigation";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AuthenticatedProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: "customer" | "admin";
}

/**
 * Fetches the server-verified authenticated user and their `public.profiles` role.
 * Always calls `supabase.auth.getUser()` — never trusts `getSession()`.
 */
export async function getCurrentProfile(): Promise<AuthenticatedProfile | null> {
  if (!isSupabaseClientEnvConfigured()) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, phone, role")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return {
      id: user.id,
      email: user.email ?? "",
      fullName: String(user.user_metadata?.full_name ?? ""),
      phone: null,
      role: "customer",
    };
  }

  const row = profile as unknown as Record<string, unknown>;
  return {
    id: String(row.id),
    email: String(row.email ?? user.email ?? ""),
    fullName: String(row.full_name ?? ""),
    phone: row.phone ? String(row.phone) : null,
    role: row.role === "admin" ? "admin" : "customer",
  };
}

export async function requireAuth(nextPath = "/account"): Promise<AuthenticatedProfile> {
  const profile = await getCurrentProfile();
  if (!profile) {
    const safeNext = sanitizeRedirectPath(nextPath, "/account");
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }
  return profile;
}

export async function requireAdmin(): Promise<AuthenticatedProfile> {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login?next=%2Fadmin");
  }
  if (profile.role !== "admin") {
    redirect("/");
  }
  return profile;
}
