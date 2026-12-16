"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/features/auth/guards";
import { reviewSubmissionSchema } from "@/features/catalog/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface ReviewActionResult {
  status: "idle" | "success" | "error";
  message: string;
}

export async function submitVerifiedReviewAction(
  _prev: ReviewActionResult,
  formData: FormData
): Promise<ReviewActionResult> {
  const profile = await requireAuth("/account/orders");
  const parsed = reviewSubmissionSchema.safeParse({
    productId: String(formData.get("productId") ?? ""),
    rating: Number(formData.get("rating")),
    title: String(formData.get("title") ?? ""),
    body: String(formData.get("body") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please complete your review.",
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: paidOrders } = await supabase
      .from("orders")
      .select("id")
      .eq("user_id", profile.id)
      .eq("payment_status", "paid");

    const paidOrderIds = (paidOrders ?? []).map((o) =>
      String((o as Record<string, unknown>).id)
    );
    if (paidOrderIds.length === 0) {
      return {
        status: "error",
        message: "Only verified purchasers can submit a product review.",
      };
    }

    const { data: purchasedItem } = await supabase
      .from("order_items")
      .select("id")
      .in("order_id", paidOrderIds)
      .eq("product_id", parsed.data.productId)
      .limit(1)
      .maybeSingle();

    if (!purchasedItem) {
      return {
        status: "error",
        message: "This piece was not found in your verified paid orders.",
      };
    }

    const { error } = await supabase.from("reviews").upsert(
      {
        product_id: parsed.data.productId,
        user_id: profile.id,
        rating: parsed.data.rating,
        title: parsed.data.title,
        body: parsed.data.body,
        is_verified_purchase: true,
      },
      { onConflict: "product_id,user_id" }
    );

    if (error) {
      return {
        status: "error",
        message: "Unable to save your review right now. Please try again.",
      };
    }

    revalidatePath("/account/orders");
    revalidatePath("/");
    return {
      status: "success",
      message: "Thank you — your verified review has been saved.",
    };
  } catch {
    return {
      status: "error",
      message: "Unable to save your review right now. Please try again.",
    };
  }
}
