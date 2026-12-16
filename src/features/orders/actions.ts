"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const lookupSchema = z.object({
  orderNumber: z.string().trim().min(6).max(40),
  email: z.string().trim().email(),
});

export interface OrderLookupResult {
  found: boolean;
  message: string;
  order?: {
    orderNumber: string;
    status: string;
    paymentStatus: string;
    totalCentavos: number;
    courierName: string | null;
    trackingNumber: string | null;
  };
}

export async function trackGuestOrderAction(input: {
  orderNumber: string;
  email: string;
}): Promise<OrderLookupResult> {
  const reqHeaders = await headers();
  const clientIp = extractClientIp(reqHeaders);
  const env = getServerEnv();
  const rate = await checkRateLimit({
    namespace: "order-track",
    key: clientIp,
    limit: 12,
    windowMs: 15 * 60 * 1000,
    upstashUrl: env.UPSTASH_REDIS_REST_URL,
    upstashToken: env.UPSTASH_REDIS_REST_TOKEN,
  });

  if (!rate.allowed) {
    return {
      found: false,
      message: "Too many tracking requests. Please wait a few minutes and try again.",
    };
  }

  const parsed = lookupSchema.safeParse(input);
  if (!parsed.success) {
    return {
      found: false,
      message: "Enter a valid order number and email address.",
    };
  }

  if (!isSupabaseClientEnvConfigured() || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      found: false,
      message: "Order tracking is currently unavailable. Please contact KASÉRA concierge.",
    };
  }

  try {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("orders")
      .select(
        "order_number, status, payment_status, total_centavos, guest_email, shipping_address_snapshot, courier_name, tracking_number, profiles ( email )"
      )
      .eq("order_number", parsed.data.orderNumber.toUpperCase())
      .maybeSingle();

    if (error || !data) {
      return {
        found: false,
        message: "No matching order found for that order number and email.",
      };
    }

    const row = data as unknown as Record<string, unknown>;
    const profile = row.profiles as Record<string, unknown> | null;
    const shippingSnapshot = row.shipping_address_snapshot as
      | Record<string, unknown>
      | null;
    const inputEmail = parsed.data.email.toLowerCase();

    const candidateEmails = [
      row.guest_email,
      profile?.email,
      shippingSnapshot?.email,
    ]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim().toLowerCase());

    if (!candidateEmails.includes(inputEmail)) {
      return {
        found: false,
        message: "No matching order found for that order number and email.",
      };
    }

    return {
      found: true,
      message: "Order located.",
      order: {
        orderNumber: String(row.order_number),
        status: String(row.status),
        paymentStatus: String(row.payment_status),
        totalCentavos: Number(row.total_centavos),
        courierName: row.courier_name ? String(row.courier_name) : null,
        trackingNumber: row.tracking_number ? String(row.tracking_number) : null,
      },
    };
  } catch {
    return {
      found: false,
      message: "Unable to check order records right now. Please try again shortly.",
    };
  }
}
