"use server";

import { z } from "zod";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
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
  const parsed = lookupSchema.safeParse(input);
  if (!parsed.success) {
    return {
      found: false,
      message: "Enter a valid order number and email address.",
    };
  }

  if (!isSupabaseClientEnvConfigured() || !getServerEnv().SUPABASE_SERVICE_ROLE_KEY) {
    return {
      found: false,
      message:
        "Order lookup requires a connected Supabase database in `.env.local`.",
    };
  }

  const admin = createAdminSupabaseClient();
  const { data } = await admin
    .from("orders")
    .select(
      "order_number, status, payment_status, total_centavos, guest_email, courier_name, tracking_number, profiles ( email )"
    )
    .eq("order_number", parsed.data.orderNumber.toUpperCase())
    .single();

  if (!data) {
    return {
      found: false,
      message: "No matching order found for that order number and email.",
    };
  }

  const row = data as unknown as Record<string, unknown>;
  const profile = row.profiles as Record<string, unknown> | null;
  const ownerEmail = String(row.guest_email ?? profile?.email ?? "").toLowerCase();

  if (ownerEmail !== parsed.data.email.toLowerCase()) {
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
}
