"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  loginCredentialsSchema,
  passwordResetRequestSchema,
  passwordUpdateSchema,
  profileUpdateSchema,
  registerSchema,
} from "@/features/catalog/schemas";
import { getClientEnv, isSupabaseClientEnvConfigured } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AuthActionResult {
  status: "idle" | "success" | "error";
  message: string;
}

async function enforceAuthRateLimit(
  namespace: string,
  limit: number,
  windowMs: number
): Promise<AuthActionResult | null> {
  const reqHeaders = await headers();
  const clientIp = extractClientIp(reqHeaders);
  const env = getServerEnv();
  const rate = await checkRateLimit({
    namespace,
    key: clientIp,
    limit,
    windowMs,
    upstashUrl: env.UPSTASH_REDIS_REST_URL,
    upstashToken: env.UPSTASH_REDIS_REST_TOKEN,
  });

  if (!rate.allowed) {
    return {
      status: "error",
      message:
        "Too many attempts in a short period. Please wait a few minutes and try again.",
    };
  }
  return null;
}

export async function loginAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  if (!isSupabaseClientEnvConfigured()) {
    return {
      status: "error",
      message: "Authentication service is currently unavailable. Please try again later.",
    };
  }

  const rateLimited = await enforceAuthRateLimit("auth-login", 10, 15 * 60 * 1000);
  if (rateLimited) return rateLimited;

  const parsed = loginCredentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please check your credentials.",
    };
  }

  try {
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
  } catch {
    return {
      status: "error",
      message: "Unable to sign in right now. Please try again shortly.",
    };
  }

  const nextPath = sanitizeRedirectPath(formData.get("next"), "/account");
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
      message: "Account registration is currently unavailable. Please try again later.",
    };
  }

  const rateLimited = await enforceAuthRateLimit("auth-register", 6, 15 * 60 * 1000);
  if (rateLimited) return rateLimited;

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

  let hasSession = false;
  try {
    const supabase = await createServerSupabaseClient();
    const { NEXT_PUBLIC_APP_URL } = getClientEnv();
    const { data, error } = await supabase.auth.signUp({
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
        message:
          "Unable to create an account with those details. If you already have an account, please sign in or reset your password.",
      };
    }

    hasSession = Boolean(data.session);
  } catch {
    return {
      status: "error",
      message: "Unable to complete registration right now. Please try again shortly.",
    };
  }

  if (hasSession) {
    revalidatePath("/", "layout");
    redirect("/account");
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
      message: "Password reset service is currently unavailable. Please try again later.",
    };
  }

  const rateLimited = await enforceAuthRateLimit("auth-reset", 5, 15 * 60 * 1000);
  if (rateLimited) return rateLimited;

  const parsed = passwordResetRequestSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please enter a valid email address.",
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { NEXT_PUBLIC_APP_URL } = getClientEnv();
    await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${NEXT_PUBLIC_APP_URL}/auth/callback?next=/account/profile`,
    });
  } catch {
    // Do not leak internal auth status; return generic guidance if request fails cleanly
    return {
      status: "error",
      message: "Unable to process your reset request right now. Please try again shortly.",
    };
  }

  // Always return generic message to prevent email enumeration
  return {
    status: "success",
    message:
      "If an account exists for that email, a single-use password reset link has been sent.",
  };
}

export async function updateProfileAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  if (!isSupabaseClientEnvConfigured()) {
    return {
      status: "error",
      message: "Profile updates are currently unavailable.",
    };
  }

  const parsed = profileUpdateSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please check your profile details.",
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { status: "error", message: "Please sign in to update your profile." };
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: parsed.data.fullName,
        phone: parsed.data.phone || null,
      })
      .eq("id", user.id);

    if (error) {
      return {
        status: "error",
        message: "Unable to save profile changes right now. Please try again.",
      };
    }

    revalidatePath("/account", "layout");
    revalidatePath("/account/profile");
    return {
      status: "success",
      message: "Your profile details have been updated.",
    };
  } catch {
    return {
      status: "error",
      message: "Unable to save profile changes right now. Please try again.",
    };
  }
}

export async function updatePasswordAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  if (!isSupabaseClientEnvConfigured()) {
    return {
      status: "error",
      message: "Password updates are currently unavailable.",
    };
  }

  const parsed = passwordUpdateSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please check your new password.",
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        status: "error",
        message: "Please sign in or open a fresh reset link to update your password.",
      };
    }

    const { error } = await supabase.auth.updateUser({
      password: parsed.data.password,
    });

    if (error) {
      return {
        status: "error",
        message: "Unable to update your password right now. Please try a different password or request a fresh reset link.",
      };
    }

    revalidatePath("/account/profile");
    return {
      status: "success",
      message: "Your password has been updated securely.",
    };
  } catch {
    return {
      status: "error",
      message: "Unable to update your password right now. Please try again.",
    };
  }
}

export async function logoutAction(): Promise<void> {
  if (isSupabaseClientEnvConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      await supabase.auth.signOut();
    } catch {
      // Proceed to redirect even if signOut encounters a transient network hiccup
    }
  }
  revalidatePath("/", "layout");
  redirect("/");
}
