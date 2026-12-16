"use server";

import { headers } from "next/headers";
import { couponCodeSchema } from "@/features/catalog/schemas";
import { calculateCouponDiscountCentavos } from "@/features/checkout/pricing";
import { SAMPLE_COUPONS } from "@/features/catalog/sample-catalog";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { formatPhpFromCentavos } from "@/lib/money";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { CouponValidationResult } from "@/types/catalog";

export async function validateCouponAction(input: {
  code: string;
  subtotalCentavos: number;
}): Promise<CouponValidationResult> {
  const reqHeaders = await headers();
  const clientIp = extractClientIp(reqHeaders);
  const env = getServerEnv();
  const rate = await checkRateLimit({
    namespace: "coupon-validate",
    key: clientIp,
    limit: 20,
    windowMs: 15 * 60 * 1000,
    upstashUrl: env.UPSTASH_REDIS_REST_URL,
    upstashToken: env.UPSTASH_REDIS_REST_TOKEN,
  });

  if (!rate.allowed) {
    return {
      valid: false,
      discountCentavos: 0,
      message: "Too many code attempts. Please wait a few minutes before trying again.",
    };
  }

  const parsed = couponCodeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      valid: false,
      discountCentavos: 0,
      message: parsed.error.issues[0]?.message ?? "Invalid discount code.",
    };
  }

  const { code, subtotalCentavos } = parsed.data;

  if (isSupabaseClientEnvConfigured() && env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const admin = createAdminSupabaseClient();
      const { data, error } = await admin
        .from("coupons")
        .select("*")
        .eq("code", code)
        .eq("is_active", true)
        .maybeSingle();

      if (error) {
        return {
          valid: false,
          discountCentavos: 0,
          message: "Unable to verify discount code right now. Please try again.",
        };
      }

      if (!data) {
        return {
          valid: false,
          discountCentavos: 0,
          message: "Invalid or expired discount code.",
        };
      }

      const now = new Date();
      if (data.starts_at && new Date(String(data.starts_at)) > now) {
        return { valid: false, discountCentavos: 0, message: "This privilege code is not active yet." };
      }
      if (data.expires_at && new Date(String(data.expires_at)) < now) {
        return { valid: false, discountCentavos: 0, message: "This privilege code has expired." };
      }
      if (
        data.usage_limit !== null &&
        Number(data.used_count ?? 0) >= Number(data.usage_limit)
      ) {
        return { valid: false, discountCentavos: 0, message: "This privilege code has reached its redemption limit." };
      }

      const minOrder = Number(data.min_order_centavos ?? 0);
      if (subtotalCentavos < minOrder) {
        return {
          valid: false,
          discountCentavos: 0,
          message: `Minimum order of ${formatPhpFromCentavos(minOrder)} is required for ${code}.`,
        };
      }

      const discountCentavos = calculateCouponDiscountCentavos(subtotalCentavos, {
        discountType: String(data.discount_type) as "percent" | "fixed_centavos",
        discountValue: Number(data.discount_value),
        minOrderCentavos: minOrder,
        maxDiscountCentavos:
          data.max_discount_centavos !== null ? Number(data.max_discount_centavos) : null,
      });

      return {
        valid: true,
        code,
        description: String(data.description ?? ""),
        discountCentavos,
        message: `Applied ${code} — saved ${formatPhpFromCentavos(discountCentavos)}.`,
      };
    } catch {
      return {
        valid: false,
        discountCentavos: 0,
        message: "Unable to verify discount code right now. Please try again.",
      };
    }
  }

  if (process.env.NODE_ENV !== "production") {
    const sample = SAMPLE_COUPONS.find((c) => c.code === code);
    if (!sample) {
      return {
        valid: false,
        discountCentavos: 0,
        message: "Code not found. Try ATELIER10 or MANILA2500 in development.",
      };
    }

    if (subtotalCentavos < sample.minOrderCentavos) {
      return {
        valid: false,
        discountCentavos: 0,
        message: `Minimum order of ${formatPhpFromCentavos(sample.minOrderCentavos)} is required for ${code}.`,
      };
    }

    const discountCentavos = calculateCouponDiscountCentavos(subtotalCentavos, sample);
    return {
      valid: true,
      code: sample.code,
      description: sample.description,
      discountCentavos,
      message: `Applied ${sample.code} — saved ${formatPhpFromCentavos(discountCentavos)}.`,
    };
  }

  return {
    valid: false,
    discountCentavos: 0,
    message: "Invalid or expired discount code.",
  };
}
