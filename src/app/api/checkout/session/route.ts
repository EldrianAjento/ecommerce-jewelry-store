import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { checkoutRequestSchema } from "@/features/catalog/schemas";
import {
  calculateCouponDiscountCentavos,
  calculateShippingFeeCentavos,
} from "@/features/checkout/pricing";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { createPayMongoCheckoutSession } from "@/lib/paymongo/checkout";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `AUR-${datePart}-${randPart}`;
}

/**
 * Real server-authoritative checkout endpoint:
 * 1. Validates payload strictly with Zod.
 * 2. Recomputes variant prices, shipping fees, and coupon discounts from PostgreSQL.
 * 3. Atomically reserves stock via `create_order_with_stock_reservation` RPC.
 * 4. Creates a live/test PayMongo Hosted Checkout Session (`POST /v1/checkout_sessions`).
 * Never simulates payment success and never accepts client-supplied prices.
 */
export async function POST(request: NextRequest) {
  let rawJson: unknown;
  try {
    rawJson = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = checkoutRequestSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Please review your shipping details.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const serverEnv = getServerEnv();
  if (
    !isSupabaseClientEnvConfigured() ||
    !serverEnv.SUPABASE_SERVICE_ROLE_KEY ||
    !serverEnv.PAYMONGO_SECRET_KEY
  ) {
    return NextResponse.json(
      {
        error:
          "Checkout payment gateway is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, and PAYMONGO_SECRET_KEY to `.env.local` to process real PayMongo transactions.",
        code: "PAYMENT_GATEWAY_UNCONFIGURED",
      },
      { status: 503 }
    );
  }

  const { items, shippingZoneCode, shippingMethod, address, couponCode, idempotencyKey } =
    parsed.data;

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const admin = createAdminSupabaseClient();

    // Fetch authoritative shipping zone
    const { data: zoneRow, error: zoneError } = await admin
      .from("shipping_zones")
      .select("*")
      .eq("code", shippingZoneCode)
      .eq("is_active", true)
      .single();

    if (zoneError || !zoneRow) {
      return NextResponse.json(
        { error: "Selected Philippine shipping zone is unavailable." },
        { status: 400 }
      );
    }

    // Fetch authoritative variants to compute subtotal & PayMongo line items
    const variantIds = items.map((i) => i.variantId);
    const { data: variantRows, error: variantError } = await admin
      .from("product_variants")
      .select("id, sku, title, price_centavos, products ( name )")
      .in("id", variantIds);

    if (variantError || !variantRows || variantRows.length !== variantIds.length) {
      return NextResponse.json(
        { error: "One or more selected jewelry variations are no longer available." },
        { status: 409 }
      );
    }

    const variantMap = new Map(
      (variantRows as unknown as Array<Record<string, unknown>>).map((row) => [
        String(row.id),
        row,
      ])
    );

    let subtotalCentavos = 0;
    const payMongoItems = items.map((item) => {
      const row = variantMap.get(item.variantId);
      const priceCentavos = Number(row?.price_centavos ?? 0);
      const product = row?.products as Record<string, unknown> | null;
      subtotalCentavos += priceCentavos * item.quantity;

      return {
        name: `${String(product?.name ?? "Fine Jewelry")} (${String(row?.title ?? "")})`,
        amount: priceCentavos,
        currency: "PHP" as const,
        quantity: item.quantity,
      };
    });

    const shippingFeeCentavos = calculateShippingFeeCentavos(
      {
        id: String(zoneRow.id),
        code: String(zoneRow.code),
        name: String(zoneRow.name),
        regions: [],
        flatRateCentavos: Number(zoneRow.flat_rate_centavos),
        freeShippingThresholdCentavos:
          zoneRow.free_shipping_threshold_centavos !== null
            ? Number(zoneRow.free_shipping_threshold_centavos)
            : null,
        estimatedDaysMin: Number(zoneRow.estimated_days_min ?? 2),
        estimatedDaysMax: Number(zoneRow.estimated_days_max ?? 5),
      },
      subtotalCentavos
    );

    // Server-side coupon validation
    let discountCentavos = 0;
    let verifiedCouponCode: string | null = null;
    if (couponCode && couponCode.trim()) {
      const normalized = couponCode.trim().toUpperCase();
      const { data: couponRow } = await admin
        .from("coupons")
        .select("*")
        .eq("code", normalized)
        .eq("is_active", true)
        .single();

      if (couponRow) {
        discountCentavos = calculateCouponDiscountCentavos(subtotalCentavos, {
          discountType: String(couponRow.discount_type) as
            | "percent"
            | "fixed_centavos",
          discountValue: Number(couponRow.discount_value),
          minOrderCentavos: Number(couponRow.min_order_centavos ?? 0),
          maxDiscountCentavos:
            couponRow.max_discount_centavos !== null
              ? Number(couponRow.max_discount_centavos)
              : null,
        });
        if (discountCentavos > 0) {
          verifiedCouponCode = normalized;
        }
      }
    }

    const orderNumber = generateOrderNumber();
    const guestLookupToken = user
      ? undefined
      : crypto.randomBytes(24).toString("hex");
    const guestLookupTokenHash = guestLookupToken
      ? crypto.createHash("sha256").update(guestLookupToken).digest("hex")
      : null;

    // Atomic PostgreSQL stock reservation & order creation
    const { data: rpcRows, error: rpcError } = await admin.rpc(
      "create_order_with_stock_reservation",
      {
        p_order_number: orderNumber,
        p_user_id: user?.id ?? null,
        p_guest_email: user ? null : address.email.toLowerCase(),
        p_guest_lookup_token_hash: guestLookupTokenHash,
        p_idempotency_key: idempotencyKey,
        p_items: items.map((i) => ({
          variant_id: i.variantId,
          quantity: i.quantity,
        })),
        p_shipping_fee_centavos: shippingFeeCentavos,
        p_discount_centavos: discountCentavos,
        p_coupon_code: verifiedCouponCode,
        p_shipping_method: shippingMethod,
        p_shipping_address: address,
        p_customer_notes: address.customerNotes || null,
        p_reservation_minutes: 20,
      }
    );

    if (rpcError || !Array.isArray(rpcRows) || rpcRows.length === 0) {
      const msg = rpcError?.message ?? "Unable to reserve inventory.";
      const isStockConflict = msg.includes("INSUFFICIENT_STOCK");
      return NextResponse.json(
        { error: msg },
        { status: isStockConflict ? 409 : 400 }
      );
    }

    const created = rpcRows[0];
    if (!created) {
      return NextResponse.json(
        { error: "Order reservation returned empty payload." },
        { status: 500 }
      );
    }

    // Build PayMongo line items matching exact server total (shipping line if > 0; net line if discounted)
    const checkoutLineItems =
      created.discount_centavos > 0
        ? [
            {
              name: `KASÉRA — Fine Jewelry Order ${created.order_number} (incl. ${verifiedCouponCode ?? "privilege"} & insured courier)`,
              amount: Number(created.total_centavos),
              currency: "PHP" as const,
              quantity: 1,
            },
          ]
        : [
            ...payMongoItems,
            ...(created.shipping_fee_centavos > 0
              ? [
                  {
                    name: shippingMethod,
                    amount: Number(created.shipping_fee_centavos),
                    currency: "PHP" as const,
                    quantity: 1,
                  },
                ]
              : []),
          ];

    try {
      const session = await createPayMongoCheckoutSession({
        orderNumber: created.order_number,
        orderId: created.order_id,
        customerName: address.recipientName,
        customerEmail: address.email,
        customerPhone: address.phone,
        lineItems: checkoutLineItems,
        totalCentavos: Number(created.total_centavos),
        guestLookupToken,
      });

      await admin.from("payments").insert({
        order_id: created.order_id,
        provider: "paymongo",
        paymongo_checkout_session_id: session.checkoutSessionId,
        paymongo_payment_intent_id: session.paymentIntentId,
        amount_centavos: Number(created.total_centavos),
        currency: "PHP",
        status: "pending",
        checkout_url: session.checkoutUrl,
      });

      return NextResponse.json({
        orderNumber: created.order_number,
        checkoutUrl: session.checkoutUrl,
      });
    } catch (payMongoError) {
      // Roll back stock reservation immediately if PayMongo API is unreachable
      await admin.rpc("release_order_reservation", {
        p_order_id: created.order_id,
        p_reason: "failed",
      });
      throw payMongoError;
    }
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unexpected error creating PayMongo checkout session.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
