"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/features/auth/guards";
import { orderStatusUpdateSchema } from "@/features/catalog/schemas";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const toggleFlagSchema = z.object({
  productId: z.string().uuid(),
  field: z.enum(["is_bestseller", "is_new_arrival"]),
  value: z.boolean(),
});

const inventoryDeltaSchema = z.object({
  variantId: z.string().uuid(),
  delta: z.number().int().min(-500).max(500),
  notes: z.string().trim().max(250).optional(),
});

export async function toggleProductFlagAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const parsed = toggleFlagSchema.safeParse({
    productId: formData.get("productId"),
    field: formData.get("field"),
    value: formData.get("value") === "true",
  });
  if (!parsed.success) return;

  const updatePayload =
    parsed.data.field === "is_bestseller"
      ? { is_bestseller: parsed.data.value }
      : { is_new_arrival: parsed.data.value };

  const supabase = await createServerSupabaseClient();
  await supabase
    .from("products")
    .update(updatePayload)
    .eq("id", parsed.data.productId);

  const serviceAdmin = createAdminSupabaseClient();
  await serviceAdmin.from("admin_audit_logs").insert({
    actor_user_id: adminProfile.id,
    action: `product.toggle_${parsed.data.field}`,
    entity_type: "products",
    entity_id: parsed.data.productId,
    after_json: { [parsed.data.field]: parsed.data.value },
  });

  revalidatePath("/admin/products");
  revalidatePath("/");
  revalidatePath("/shop");
}

export async function adjustInventoryAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const parsed = inventoryDeltaSchema.safeParse({
    variantId: formData.get("variantId"),
    delta: Number(formData.get("delta")),
    notes: String(formData.get("notes") ?? "Manual admin restock"),
  });
  if (!parsed.success) return;

  const serviceAdmin = createAdminSupabaseClient();
  await serviceAdmin.rpc("adjust_variant_inventory", {
    p_variant_id: parsed.data.variantId,
    p_delta: parsed.data.delta,
    p_actor_id: adminProfile.id,
    p_notes: parsed.data.notes ?? null,
  });

  revalidatePath("/admin/inventory");
  revalidatePath("/admin");
}

export async function updateOrderStatusAction(formData: FormData) {
  const adminProfile = await requireAdmin();
  const parsed = orderStatusUpdateSchema.safeParse({
    orderId: formData.get("orderId"),
    status: formData.get("status"),
    courierName: formData.get("courierName") || null,
    trackingNumber: formData.get("trackingNumber") || null,
  });
  if (!parsed.success) return;

  const supabase = await createServerSupabaseClient();
  await supabase
    .from("orders")
    .update({
      status: parsed.data.status,
      courier_name: parsed.data.courierName,
      tracking_number: parsed.data.trackingNumber,
      ...(parsed.data.status === "shipped"
        ? { shipped_at: new Date().toISOString() }
        : {}),
      ...(parsed.data.status === "delivered"
        ? { delivered_at: new Date().toISOString() }
        : {}),
    })
    .eq("id", parsed.data.orderId);

  const serviceAdmin = createAdminSupabaseClient();
  await serviceAdmin.from("admin_audit_logs").insert({
    actor_user_id: adminProfile.id,
    action: "order.update_status",
    entity_type: "orders",
    entity_id: parsed.data.orderId,
    after_json: parsed.data,
  });

  revalidatePath("/admin/orders");
  revalidatePath("/admin");
}
