"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireAuth } from "@/features/auth/guards";
import {
  savedAddressIdSchema,
  savedAddressSchema,
} from "@/features/catalog/schemas";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AddressActionResult {
  status: "idle" | "success" | "error";
  message: string;
}

const MAX_SAVED_ADDRESSES = 10;

async function enforceAddressRateLimit(
  userId: string
): Promise<AddressActionResult | null> {
  const reqHeaders = await headers();
  const clientIp = extractClientIp(reqHeaders);
  const env = getServerEnv();
  const rate = await checkRateLimit({
    namespace: "account-addresses",
    key: `${userId}:${clientIp}`,
    limit: 25,
    windowMs: 15 * 60 * 1000,
    upstashUrl: env.UPSTASH_REDIS_REST_URL,
    upstashToken: env.UPSTASH_REDIS_REST_TOKEN,
  });

  if (!rate.allowed) {
    return {
      status: "error",
      message: "Too many address updates in a short time. Please try again shortly.",
    };
  }
  return null;
}

export async function createAddressAction(
  _prev: AddressActionResult,
  formData: FormData
): Promise<AddressActionResult> {
  if (!isSupabaseClientEnvConfigured()) {
    return {
      status: "error",
      message: "Saved addresses are unavailable while database storage is offline.",
    };
  }

  const profile = await requireAuth("/account/addresses");
  const rateLimited = await enforceAddressRateLimit(profile.id);
  if (rateLimited) return rateLimited;

  const parsed = savedAddressSchema.safeParse({
    label: formData.get("label") ?? "Home",
    recipientName: formData.get("recipientName"),
    phone: formData.get("phone"),
    streetLine1: formData.get("streetLine1"),
    streetLine2: formData.get("streetLine2") ?? "",
    barangay: formData.get("barangay"),
    cityMunicipality: formData.get("cityMunicipality"),
    province: formData.get("province"),
    region: formData.get("region") ?? "METRO_MANILA",
    postalCode: formData.get("postalCode"),
    isDefault: formData.get("isDefault") === "on" || formData.get("isDefault") === "true",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        parsed.error.issues[0]?.message ??
        "Please verify all Philippine shipping address fields.",
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: existingRows, error: countError } = await supabase
      .from("customer_addresses")
      .select("id")
      .eq("user_id", profile.id);

    if (countError) {
      return {
        status: "error",
        message: "Unable to verify existing saved addresses. Please try again.",
      };
    }

    const existingCount = existingRows?.length ?? 0;
    if (existingCount >= MAX_SAVED_ADDRESSES) {
      return {
        status: "error",
        message: `You can save up to ${MAX_SAVED_ADDRESSES} shipping addresses. Please remove one before adding another.`,
      };
    }

    const shouldBeDefault = existingCount === 0 || parsed.data.isDefault;

    if (shouldBeDefault && existingCount > 0) {
      const { error: unsetError } = await supabase
        .from("customer_addresses")
        .update({ is_default: false })
        .eq("user_id", profile.id)
        .eq("is_default", true);

      if (unsetError) {
        return {
          status: "error",
          message: "Unable to update your default address right now. Please try again.",
        };
      }
    }

    const { error: insertError } = await supabase
      .from("customer_addresses")
      .insert({
        user_id: profile.id,
        label: parsed.data.label,
        recipient_name: parsed.data.recipientName,
        phone: parsed.data.phone,
        street_line1: parsed.data.streetLine1,
        street_line2: parsed.data.streetLine2 || null,
        barangay: parsed.data.barangay,
        city_municipality: parsed.data.cityMunicipality,
        province: parsed.data.province,
        region: parsed.data.region,
        postal_code: parsed.data.postalCode,
        is_default: shouldBeDefault,
      });

    if (insertError) {
      return {
        status: "error",
        message: "Unable to save this address right now. Please check your details and try again.",
      };
    }

    revalidatePath("/account/addresses");
    revalidatePath("/checkout");
    return {
      status: "success",
      message: "Your Philippine shipping address has been saved.",
    };
  } catch {
    return {
      status: "error",
      message: "Unable to save this address right now. Please try again.",
    };
  }
}

export async function setDefaultAddressAction(
  _prev: AddressActionResult,
  formData: FormData
): Promise<AddressActionResult> {
  if (!isSupabaseClientEnvConfigured()) {
    return { status: "error", message: "Saved addresses are currently unavailable." };
  }

  const profile = await requireAuth("/account/addresses");
  const rateLimited = await enforceAddressRateLimit(profile.id);
  if (rateLimited) return rateLimited;

  const parsed = savedAddressIdSchema.safeParse({
    addressId: formData.get("addressId"),
  });
  if (!parsed.success) {
    return { status: "error", message: "Invalid address selection." };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: target, error: lookupError } = await supabase
      .from("customer_addresses")
      .select("id")
      .eq("id", parsed.data.addressId)
      .eq("user_id", profile.id)
      .maybeSingle();

    if (lookupError || !target) {
      return { status: "error", message: "That saved address could not be found." };
    }

    const { error: clearError } = await supabase
      .from("customer_addresses")
      .update({ is_default: false })
      .eq("user_id", profile.id)
      .eq("is_default", true);

    if (clearError) {
      return { status: "error", message: "Unable to switch default address right now." };
    }

    const { error: setError } = await supabase
      .from("customer_addresses")
      .update({ is_default: true })
      .eq("id", parsed.data.addressId)
      .eq("user_id", profile.id);

    if (setError) {
      return { status: "error", message: "Unable to set default address right now." };
    }

    revalidatePath("/account/addresses");
    revalidatePath("/checkout");
    return { status: "success", message: "Default shipping address updated." };
  } catch {
    return { status: "error", message: "Unable to update default address right now." };
  }
}

export async function deleteAddressAction(
  _prev: AddressActionResult,
  formData: FormData
): Promise<AddressActionResult> {
  if (!isSupabaseClientEnvConfigured()) {
    return { status: "error", message: "Saved addresses are currently unavailable." };
  }

  const profile = await requireAuth("/account/addresses");
  const rateLimited = await enforceAddressRateLimit(profile.id);
  if (rateLimited) return rateLimited;

  const parsed = savedAddressIdSchema.safeParse({
    addressId: formData.get("addressId"),
  });
  if (!parsed.success) {
    return { status: "error", message: "Invalid address selection." };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: deleted, error: deleteError } = await supabase
      .from("customer_addresses")
      .delete()
      .eq("id", parsed.data.addressId)
      .eq("user_id", profile.id)
      .select("id, is_default")
      .maybeSingle();

    if (deleteError || !deleted) {
      return { status: "error", message: "Unable to remove that address right now." };
    }

    const deletedRow = deleted as unknown as Record<string, unknown>;
    if (Boolean(deletedRow.is_default)) {
      const { data: remaining } = await supabase
        .from("customer_addresses")
        .select("id")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(1);

      const nextRow = (remaining as unknown as Array<Record<string, unknown>> | null)?.[0];
      if (nextRow?.id) {
        await supabase
          .from("customer_addresses")
          .update({ is_default: true })
          .eq("id", String(nextRow.id))
          .eq("user_id", profile.id);
      }
    }

    revalidatePath("/account/addresses");
    revalidatePath("/checkout");
    return { status: "success", message: "Shipping address removed." };
  } catch {
    return { status: "error", message: "Unable to remove that address right now." };
  }
}
