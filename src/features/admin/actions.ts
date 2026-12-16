"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/features/auth/guards";
import { orderStatusUpdateSchema } from "@/features/catalog/schemas";
import { getServerEnv } from "@/lib/env.server";
import { extractClientIp } from "@/lib/security/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AdminActionResult {
  status: "idle" | "success" | "error";
  message: string;
}

const toggleFlagSchema = z.object({
  productId: z.string().uuid(),
  field: z.enum(["is_bestseller", "is_new_arrival"]),
  value: z.boolean(),
});

const inventoryDeltaSchema = z.object({
  variantId: z.string().uuid(),
  delta: z
    .number()
    .int()
    .min(-500, "Delta cannot be less than -500.")
    .max(500, "Delta cannot exceed +500.")
    .refine((v) => v !== 0, "Adjustment delta cannot be 0."),
  notes: z.string().trim().max(250).optional(),
});

async function getAuditRequestMeta() {
  const reqHeaders = await headers();
  return {
    ip_address: extractClientIp(reqHeaders),
    user_agent: (reqHeaders.get("user-agent") ?? "").slice(0, 250) || null,
  };
}

export async function toggleProductFlagAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  const adminProfile = await requireAdmin();
  if (!getServerEnv().SUPABASE_SERVICE_ROLE_KEY) {
    return {
      status: "error",
      message: "Admin service credentials are not configured.",
    };
  }

  const parsed = toggleFlagSchema.safeParse({
    productId: formData.get("productId"),
    field: formData.get("field"),
    value: formData.get("value") === "true",
  });
  if (!parsed.success) {
    return { status: "error", message: "Invalid product flag request." };
  }

  const updatePayload =
    parsed.data.field === "is_bestseller"
      ? { is_bestseller: parsed.data.value }
      : { is_new_arrival: parsed.data.value };

  try {
    const supabase = await createServerSupabaseClient();
    const { data: beforeRow } = await supabase
      .from("products")
      .select("is_bestseller, is_new_arrival")
      .eq("id", parsed.data.productId)
      .maybeSingle();

    const { error: updateError } = await supabase
      .from("products")
      .update(updatePayload)
      .eq("id", parsed.data.productId);

    if (updateError) {
      return {
        status: "error",
        message: "Failed to update product merchandising flag.",
      };
    }

    const serviceAdmin = createAdminSupabaseClient();
    const meta = await getAuditRequestMeta();
    await serviceAdmin.from("admin_audit_logs").insert({
      actor_user_id: adminProfile.id,
      action: `product.toggle_${parsed.data.field}`,
      entity_type: "products",
      entity_id: parsed.data.productId,
      before_json: beforeRow ?? null,
      after_json: updatePayload,
      ...meta,
    });

    revalidatePath("/admin/products");
    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath("/best-sellers");
    revalidatePath("/viewer");

    return { status: "success", message: "Updated." };
  } catch {
    return { status: "error", message: "Unexpected error updating product flag." };
  }
}

export async function adjustInventoryAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  const adminProfile = await requireAdmin();
  if (!getServerEnv().SUPABASE_SERVICE_ROLE_KEY) {
    return {
      status: "error",
      message: "Admin service credentials are not configured.",
    };
  }

  const parsed = inventoryDeltaSchema.safeParse({
    variantId: formData.get("variantId"),
    delta: Number(formData.get("delta")),
    notes: String(formData.get("notes") ?? "Manual admin adjustment"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid stock adjustment.",
    };
  }

  try {
    const serviceAdmin = createAdminSupabaseClient();
    const { error: rpcError } = await serviceAdmin.rpc("adjust_variant_inventory", {
      p_variant_id: parsed.data.variantId,
      p_delta: parsed.data.delta,
      p_actor_id: adminProfile.id,
      p_notes: parsed.data.notes || null,
    });

    if (rpcError) {
      const belowReserved = rpcError.message.includes("STOCK_BELOW_RESERVED");
      return {
        status: "error",
        message: belowReserved
          ? "Cannot reduce stock below currently reserved checkout units."
          : "Inventory adjustment failed. Please try again.",
      };
    }

    const meta = await getAuditRequestMeta();
    await serviceAdmin.from("admin_audit_logs").insert({
      actor_user_id: adminProfile.id,
      action: "inventory.adjust",
      entity_type: "product_variants",
      entity_id: parsed.data.variantId,
      after_json: { delta: parsed.data.delta, notes: parsed.data.notes ?? null },
      ...meta,
    });

    revalidatePath("/admin/inventory");
    revalidatePath("/admin");
    revalidatePath("/shop");
    revalidatePath("/viewer");

    return {
      status: "success",
      message: `Stock ${parsed.data.delta > 0 ? `+${parsed.data.delta}` : parsed.data.delta} saved.`,
    };
  } catch {
    return {
      status: "error",
      message: "Unexpected error adjusting inventory.",
    };
  }
}

export async function updateOrderStatusAction(
  _prev: AdminActionResult,
  formData: FormData
): Promise<AdminActionResult> {
  const adminProfile = await requireAdmin();
  if (!getServerEnv().SUPABASE_SERVICE_ROLE_KEY) {
    return {
      status: "error",
      message: "Admin service credentials are not configured.",
    };
  }

  const parsed = orderStatusUpdateSchema.safeParse({
    orderId: formData.get("orderId"),
    status: formData.get("status"),
    courierName: formData.get("courierName") || null,
    trackingNumber: formData.get("trackingNumber") || null,
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid order update.",
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: currentOrder, error: fetchError } = await supabase
      .from("orders")
      .select(
        "id, status, payment_status, courier_name, tracking_number, shipped_at, delivered_at"
      )
      .eq("id", parsed.data.orderId)
      .maybeSingle();

    if (fetchError || !currentOrder) {
      return { status: "error", message: "Order not found." };
    }

    const currentStatus = String(currentOrder.status);
    const currentPaymentStatus = String(currentOrder.payment_status);
    const targetStatus = parsed.data.status;

    // Preserve webhook-authoritative payment integrity: never manually mark unpaid orders as paid/fulfilled
    if (
      currentPaymentStatus !== "paid" &&
      (targetStatus === "paid" ||
        targetStatus === "processing" ||
        targetStatus === "shipped" ||
        targetStatus === "delivered")
    ) {
      return {
        status: "error",
        message:
          "Unpaid orders cannot be marked paid or fulfilled manually. PayMongo webhook confirmation is authoritative.",
      };
    }

    const serviceAdmin = createAdminSupabaseClient();

    // Release reserved inventory atomically when cancelling a pending_payment order
    if (currentStatus === "pending_payment" && targetStatus === "cancelled") {
      const { error: releaseError } = await serviceAdmin.rpc(
        "release_order_reservation",
        {
          p_order_id: parsed.data.orderId,
          p_reason: "cancelled",
        }
      );

      if (releaseError) {
        return {
          status: "error",
          message: "Unable to release reserved stock for this order.",
        };
      }
    }

    const nowIso = new Date().toISOString();
    const updatePatch: Record<string, unknown> = {
      status: targetStatus,
      courier_name: parsed.data.courierName,
      tracking_number: parsed.data.trackingNumber,
    };

    if (targetStatus === "shipped" && !currentOrder.shipped_at) {
      updatePatch.shipped_at = nowIso;
    }
    if (targetStatus === "delivered" && !currentOrder.delivered_at) {
      updatePatch.delivered_at = nowIso;
    }
    if (targetStatus === "cancelled") {
      updatePatch.cancelled_at = nowIso;
      updatePatch.reservation_expires_at = null;
    }

    const { error: updateError } = await supabase
      .from("orders")
      .update(updatePatch)
      .eq("id", parsed.data.orderId);

    if (updateError) {
      return {
        status: "error",
        message: "Unable to save order status changes.",
      };
    }

    const meta = await getAuditRequestMeta();
    await serviceAdmin.from("admin_audit_logs").insert({
      actor_user_id: adminProfile.id,
      action: "order.update_status",
      entity_type: "orders",
      entity_id: parsed.data.orderId,
      before_json: {
        status: currentStatus,
        courier_name: currentOrder.courier_name,
        tracking_number: currentOrder.tracking_number,
      },
      after_json: {
        status: targetStatus,
        courier_name: parsed.data.courierName,
        tracking_number: parsed.data.trackingNumber,
      },
      ...meta,
    });

    revalidatePath("/admin/orders");
    revalidatePath("/admin");
    revalidatePath("/account/orders");

    return { status: "success", message: "Order updated." };
  } catch {
    return {
      status: "error",
      message: "Unexpected error updating order.",
    };
  }
}
