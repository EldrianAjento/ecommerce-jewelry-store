"use server";

import { newsletterSchema } from "@/features/catalog/schemas";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export interface NewsletterActionState {
  status: "idle" | "success" | "error";
  message: string;
}

export async function subscribeNewsletterAction(
  _prevState: NewsletterActionState,
  formData: FormData
): Promise<NewsletterActionState> {
  const parsed = newsletterSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please enter a valid email address.",
    };
  }

  const email = parsed.data.email.toLowerCase();

  if (isSupabaseClientEnvConfigured() && getServerEnv().SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const admin = createAdminSupabaseClient();
      const { error } = await admin
        .from("newsletter_subscribers")
        .upsert({ email, status: "subscribed" }, { onConflict: "email" });

      if (error) {
        return {
          status: "error",
          message: "Unable to complete subscription right now. Please try again shortly.",
        };
      }

      return {
        status: "success",
        message: "Welcome to KASÉRA — Fine Jewelry. Private invitations and new releases will arrive in your inbox.",
      };
    } catch {
      return {
        status: "error",
        message: "Database connection unavailable. Please try again later.",
      };
    }
  }

  if (process.env.NODE_ENV !== "production") {
    return {
      status: "success",
      message:
        "Email validated. Connect Supabase in `.env.local` to persist subscriptions to `newsletter_subscribers`.",
    };
  }

  return {
    status: "error",
    message: "Newsletter service is not configured yet.",
  };
}
