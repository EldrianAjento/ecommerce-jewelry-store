import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { checkoutRequestSchema } from "@/features/catalog/schemas";
import {
  calculateCouponDiscountCentavos,
  calculateShippingFeeCentavos,
} from "@/features/checkout/pricing";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { formatPhpFromCentavos } from "@/lib/money";
import { createPayMongoCheckoutSession } from "@/lib/paymongo/checkout";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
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
 * 1. Enforces per-IP rate limiting to prevent reservation DoS.
 * 2. Validates payload strictly with Zod.
 * 3. Recomputes variant prices, shipping fees, and full coupon eligibility from PostgreSQL.
 * 4. Atomically reserves stock via `create_order_with_stock_reservation` RPC with safe idempotency handling.
 * 5. Creates (or reuses) a live/test PayMongo Hosted Checkout Session (`POST /v1/checkout_sessions`).
 */
export async function POST(request: NextRequest) {
  const serverEnv = getServerEnv();
  const clientIp = extractClientIp(request.headers);
  const rate = await checkRateLimit({
    namespace: "checkout-session",
    key: clientIp,
    limit: 12,
    windowMs: 15 * 60 * 1000,
    upstashUrl: serverEnv.UPSTASH_REDIS_REST_URL,
    upstashToken: serverEnv.UPSTASH_REDIS_REST_TOKEN,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Too many checkout attempts from this connection. Please wait a few minutes and try again.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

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
      },
      { status: 400 }
    );
  }

  if (
    !isSupabaseClientEnvConfigured() ||
    !serverEnv.SUPABASE_SERVICE_ROLE_KEY ||
    !serverEnv.PAYMONGO_SECRET_KEY
  ) {
    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === "production"
            ? "Online checkout is temporarily unavailable. Please contact KASÉRA concierge."
            : "Checkout payment gateway is not configured yet. Configure Supabase and PayMongo keys in your local environment to process real PayMongo transactions.",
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

    // Check if an order already exists for this idempotencyKey before re-running logic
    const { data: existingOrder } = await admin
      .from("orders")
      .select("id, order_number, status, total_centavos")
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();

    if (existingOrder) {
      if (String(existingOrder.status) !== "pending_payment") {
        return NextResponse.json(
          {
            error:
              "Your previous checkout attempt has expired or closed. Please click Pay again to start a fresh session.",
            code: "STALE_IDEMPOTENCY_KEY",
          },
          { status: 409 }
        );
      }

      const { data: existingPayment } = await admin
        .from("payments")
        .select("checkout_url")
        .eq("order_id", String(existingOrder.id))
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingPayment?.checkout_url) {
        return NextResponse.json({
          orderNumber: String(existingOrder.order_number),
          checkoutUrl: String(existingPayment.checkout_url),
        });
      }
    }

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
      .select("id, sku, title, price_centavos, is_active, products ( name, status )")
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

    // Strict server-side coupon validation (never silently drop a user-supplied invalid coupon)
    let discountCentavos = 0;
    let verifiedCouponCode: string | null = null;
    if (couponCode && couponCode.trim()) {
      const normalized = couponCode.trim().toUpperCase();
      const { data: couponRow, error: couponError } = await admin
        .from("coupons")
        .select("*")
        .eq("code", normalized)
        .eq("is_active", true)
        .maybeSingle();

      if (couponError || !couponRow) {
        return NextResponse.json(
          { error: `Privilege code "${normalized}" is invalid or no longer active.` },
          { status: 400 }
        );
      }

      const now = new Date();
      if (couponRow.starts_at && new Date(String(couponRow.starts_at)) > now) {
        return NextResponse.json(
          { error: `Privilege code "${normalized}" is not active yet.` },
          { status: 400 }
        );
      }
      if (couponRow.expires_at && new Date(String(couponRow.expires_at)) < now) {
        return NextResponse.json(
          { error: `Privilege code "${normalized}" has expired.` },
          { status: 400 }
        );
      }
      if (
        couponRow.usage_limit !== null &&
        Number(couponRow.used_count ?? 0) >= Number(couponRow.usage_limit)
      ) {
        return NextResponse.json(
          { error: `Privilege code "${normalized}" has reached its redemption limit.` },
          { status: 400 }
        );
      }

      const minOrderCentavos = Number(couponRow.min_order_centavos ?? 0);
      if (subtotalCentavos < minOrderCentavos) {
        return NextResponse.json(
          {
            error: `Minimum order of ${formatPhpFromCentavos(minOrderCentavos)} is required for "${normalized}".`,
          },
          { status: 400 }
        );
      }

      discountCentavos = calculateCouponDiscountCentavos(subtotalCentavos, {
        discountType: String(couponRow.discount_type) as
          | "percent"
          | "fixed_centavos",
        discountValue: Number(couponRow.discount_value),
        minOrderCentavos,
        maxDiscountCentavos:
          couponRow.max_discount_centavos !== null
            ? Number(couponRow.max_discount_centavos)
            : null,
      });

      if (discountCentavos <= 0) {
        return NextResponse.json(
          { error: `Privilege code "${normalized}" cannot be applied to this bag.` },
          { status: 400 }
        );
      }
      verifiedCouponCode = normalized;
    }

    const expectedTotalCentavos =
      subtotalCentavos + shippingFeeCentavos - discountCentavos;
    if (expectedTotalCentavos < 100) {
      return NextResponse.json(
        {
          error:
            "Order total must be at least ₱1.00 for online settlement. Please review your bag or contact concierge.",
        },
        { status: 400 }
      );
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
      const rawMsg = rpcError?.message ?? "";
      const isStockConflict = rawMsg.includes("INSUFFICIENT_STOCK");
      if (!isStockConflict) {
        console.error("[Checkout Session] Reservation RPC failed:", {
          code: rpcError?.code,
          message: rawMsg,
        });
      }
      return NextResponse.json(
        {
          error: isStockConflict
            ? "One or more selected pieces no longer have enough available stock. Please adjust your bag quantities."
            : "Unable to reserve inventory for your order. Please review your bag and try again.",
        },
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

    // Build PayMongo line items matching exact server-computed total
    const createdTotalCentavos = Number(created.total_centavos);
    const createdSubtotalCentavos = Number(created.subtotal_centavos);
    const createdShippingCentavos = Number(created.shipping_fee_centavos);
    const useConsolidatedLine =
      Number(created.discount_centavos) > 0 ||
      createdSubtotalCentavos !== subtotalCentavos;

    const checkoutLineItems = useConsolidatedLine
      ? [
          {
            name: `KASÉRA — Fine Jewelry Order ${created.order_number}${verifiedCouponCode ? ` (incl. ${verifiedCouponCode})` : ""}`,
            amount: createdTotalCentavos,
            currency: "PHP" as const,
            quantity: 1,
          },
        ]
      : [
          ...payMongoItems,
          ...(createdShippingCentavos > 0
            ? [
                {
                  name: shippingMethod,
                  amount: createdShippingCentavos,
                  currency: "PHP" as const,
                  quantity: 1,
                },
              ]
            : []),
        ];

    try {
      const session = await createPayMongoCheckoutSession({
        orderNumber: String(created.order_number),
        orderId: String(created.order_id),
        customerName: address.recipientName,
        customerEmail: address.email,
        customerPhone: address.phone,
        lineItems: checkoutLineItems,
        totalCentavos: createdTotalCentavos,
        guestLookupToken,
        idempotencyKey,
      });

      const { error: paymentInsertError } = await admin.from("payments").insert({
        order_id: created.order_id,
        provider: "paymongo",
        paymongo_checkout_session_id: session.checkoutSessionId,
        paymongo_payment_intent_id: session.paymentIntentId,
        amount_centavos: createdTotalCentavos,
        currency: "PHP",
        status: "pending",
        checkout_url: session.checkoutUrl,
      });

      if (paymentInsertError) {
        throw new Error(
          `Failed to persist pending payment record: ${paymentInsertError.message}`
        );
      }

      return NextResponse.json({
        orderNumber: created.order_number,
        checkoutUrl: session.checkoutUrl,
      });
    } catch (payMongoError) {
      // Roll back stock reservation immediately if PayMongo or payment record insert fails
      const { error: rollbackError } = await admin.rpc(
        "release_order_reservation",
        {
          p_order_id: created.order_id,
          p_reason: "failed",
        }
      );
      if (rollbackError) {
        console.error("[Checkout Session] Rollback RPC failed:", {
          orderId: created.order_id,
          message: rollbackError.message,
        });
      }
      throw payMongoError;
    }
  } catch (error) {
    console.error("[Checkout Session] Unhandled checkout error:", {
      message: error instanceof Error ? error.message : "Unknown error",
    });
    return NextResponse.json(
      {
        error:
          "Unable to start your PayMongo checkout session right now. Please try again shortly.",
      },
      { status: 502 }
    );
  }
}
