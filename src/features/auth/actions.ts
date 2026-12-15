"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  authCredentialsSchema,
  registerSchema,
} from "@/features/catalog/schemas";
import { getClientEnv, isSupabaseClientEnvConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AuthActionResult {
  status: "idle" | "success" | "error";
  message: string;
}

function sanitizeNextPath(raw: FormDataEntryValue | null): string {
  if (typeof raw !== "string") return "/account";
  return /^\/(?!\/)/.test(raw) ? raw : "/account";
}

export async function loginAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  if (!isSupabaseClientEnvConfigured()) {
    return {
      status: "error",
      message:
        "Supabase Auth is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to `.env.local`.",
    };
  }

  const parsed = authCredentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please check your credentials.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return {
      status: "error",
      message: "Invalid email or password. Please try again.",
    };
  }

  const nextPath = sanitizeNextPath(formData.get("next"));
  revalidatePath("/", "layout");
  redirect(nextPath);
}

export async function registerAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  if (!isSupabaseClientEnvConfigured()) {
    return {
      status: "error",
      message:
        "Supabase Auth is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to `.env.local`.",
    };
  }

  const parsed = registerSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please complete all fields.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { NEXT_PUBLIC_APP_URL } = getClientEnv();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${NEXT_PUBLIC_APP_URL}/auth/callback?next=/account`,
    },
  });

  if (error) {
    return {
      status: "error",
      message: error.message,
    };
  }

  return {
    status: "success",
    message:
      "Account created. Please check your email inbox to confirm your address before signing in.",
  };
}

export async function requestPasswordResetAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  if (!isSupabaseClientEnvConfigured()) {
    return {
      status: "error",
      message:
        "Supabase Auth is not configured yet. Add your Supabase keys to `.env.local`.",
    };
  }

  const email = String(formData.get("email") ?? "").trim();
  if (!email || !email.includes("@")) {
    return { status: "error", message: "Please enter a valid email address." };
  }

  const supabase = await createServerSupabaseClient();
  const { NEXT_PUBLIC_APP_URL } = getClientEnv();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${NEXT_PUBLIC_APP_URL}/auth/callback?next=/account/profile`,
  });

  // Always return generic message to prevent email enumeration
  return {
    status: "success",
    message:
      "If an account exists for that email, a single-use password reset link has been sent.",
  };
}

export async function logoutAction(): Promise<void> {
  if (isSupabaseClientEnvConfigured()) {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/");
}
