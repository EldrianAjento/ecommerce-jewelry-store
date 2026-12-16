import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env.server";
import { verifyPayMongoWebhookSignature } from "@/lib/paymongo/webhook";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Authoritative PayMongo Webhook Endpoint.
 * - Verifies `Paymongo-Signature` HMAC-SHA256 over `${t}.${rawBody}` (constant-time + 300s replay check).
 * - Enforces idempotency via `UNIQUE (event_id)` in `public.webhook_events` while allowing retries of previously failed deliveries.
 * - Confirms orders atomically through `confirm_order_payment` PostgreSQL RPC and never swallows RPC errors.
 */
export async function POST(request: NextRequest) {
  const { PAYMONGO_WEBHOOK_SECRET, PAYMONGO_MODE } = getServerEnv();
  if (!PAYMONGO_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: "PAYMONGO_WEBHOOK_SECRET is not configured." },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const signatureHeader = request.headers.get("paymongo-signature");

  const verification = verifyPayMongoWebhookSignature({
    rawBody,
    signatureHeader,
    webhookSecret: PAYMONGO_WEBHOOK_SECRET,
    mode: PAYMONGO_MODE,
  });

  if (!verification.valid) {
    return NextResponse.json(
      { error: verification.reason ?? "Invalid webhook signature" },
      { status: 400 }
    );
  }

  let parsedEvent: Record<string, unknown>;
  try {
    parsedEvent = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
  }

  const eventData = parsedEvent.data as Record<string, unknown> | undefined;
  const eventId = typeof eventData?.id === "string" ? eventData.id : null;
  const eventAttrs = eventData?.attributes as Record<string, unknown> | undefined;
  const eventType =
    typeof eventAttrs?.type === "string" ? eventAttrs.type : "unknown";

  if (!eventId) {
    return NextResponse.json({ error: "Missing PayMongo event ID" }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();

  // Deduplicate strictly via UNIQUE (event_id); allow PayMongo retries if prior attempt failed.
  const { error: insertError } = await admin.from("webhook_events").insert({
    provider: "paymongo",
    event_id: eventId,
    event_type: eventType,
    signature_verified: true,
    processing_status: "received",
    payload_json: parsedEvent,
  });

  if (insertError) {
    if (insertError.code === "23505") {
      const { data: existingEvent, error: lookupError } = await admin
        .from("webhook_events")
        .select("processing_status")
        .eq("event_id", eventId)
        .single();

      if (lookupError) {
        return NextResponse.json(
          { error: "Unable to verify existing webhook state" },
          { status: 500 }
        );
      }

      const priorStatus = String(existingEvent?.processing_status ?? "");
      if (priorStatus === "processed" || priorStatus === "ignored") {
        return NextResponse.json(
          { received: true, duplicate: true },
          { status: 200 }
        );
      }
      // Prior attempt failed or was interrupted: continue to re-process safely.
    } else {
      return NextResponse.json(
        { error: "Failed to persist webhook audit event" },
        { status: 500 }
      );
    }
  }

  try {
    const resource = eventAttrs?.data as Record<string, unknown> | undefined;
    const resourceAttrs = resource?.attributes as Record<string, unknown> | undefined;
    const metadata = resourceAttrs?.metadata as Record<string, unknown> | undefined;

    let finalStatus: "processed" | "ignored" = "processed";

    if (eventType === "checkout_session.payment.paid") {
      const checkoutSessionId =
        typeof resource?.id === "string" ? resource.id : null;
      const paymentsArr = Array.isArray(resourceAttrs?.payments)
        ? (resourceAttrs.payments as Array<Record<string, unknown>>)
        : [];

      // Select the settled ("paid") payment rather than blindly grabbing index 0
      const paidPayment =
        paymentsArr.find((p) => {
          const attrs = p?.attributes as Record<string, unknown> | undefined;
          return attrs?.status === "paid";
        }) ?? paymentsArr[paymentsArr.length - 1];

      const paymentAttrs = paidPayment?.attributes as
        | Record<string, unknown>
        | undefined;
      const source = paymentAttrs?.source as Record<string, unknown> | undefined;

      const paidAmountCentavos = Number(paymentAttrs?.amount ?? 0);
      if (!Number.isSafeInteger(paidAmountCentavos) || paidAmountCentavos <= 0) {
        throw new Error(
          `Paid webhook missing valid positive payment amount for event ${eventId}.`
        );
      }

      const paymentMethod =
        typeof source?.type === "string" ? source.type : "unknown";
      const paymongoPaymentId =
        typeof paidPayment?.id === "string" ? paidPayment.id : null;
      const paymentIntent = resourceAttrs?.payment_intent as
        | Record<string, unknown>
        | null;
      const paymentIntentId =
        typeof paymentIntent?.id === "string" ? paymentIntent.id : null;

      let orderId =
        typeof metadata?.order_id === "string" ? metadata.order_id : null;

      if (!orderId && checkoutSessionId) {
        const { data: paymentRow, error: paymentLookupError } = await admin
          .from("payments")
          .select("order_id")
          .eq("paymongo_checkout_session_id", checkoutSessionId)
          .limit(1)
          .maybeSingle();

        if (paymentLookupError) {
          throw new Error(
            `Order lookup failed for checkout session ${checkoutSessionId}: ${paymentLookupError.message}`
          );
        }
        orderId = paymentRow ? String(paymentRow.order_id) : null;
      }

      if (!orderId) {
        finalStatus = "ignored";
      } else {
        const { data: rpcOutcome, error: rpcError } = await admin.rpc(
          "confirm_order_payment",
          {
            p_order_id: orderId,
            p_paymongo_payment_id: paymongoPaymentId,
            p_paymongo_payment_intent_id: paymentIntentId,
            p_payment_method: paymentMethod,
            p_paid_centavos: paidAmountCentavos,
          }
        );

        if (rpcError) {
          throw new Error(`confirm_order_payment RPC failed: ${rpcError.message}`);
        }

        if (
          rpcOutcome === "amount_mismatch" ||
          rpcOutcome === "requires_manual_refund"
        ) {
          console.error("[PayMongo Webhook] Order flagged for manual review:", {
            eventId,
            orderId,
            outcome: rpcOutcome,
            paymongoPaymentId,
          });
        }
      }
    } else if (eventType === "checkout_session.expired") {
      // Only release reservation when the entire Checkout Session expires (not on a single failed card attempt)
      let orderId =
        typeof metadata?.order_id === "string" ? metadata.order_id : null;
      const checkoutSessionId =
        typeof resource?.id === "string" ? resource.id : null;

      if (!orderId && checkoutSessionId) {
        const { data: paymentRow } = await admin
          .from("payments")
          .select("order_id")
          .eq("paymongo_checkout_session_id", checkoutSessionId)
          .limit(1)
          .maybeSingle();
        orderId = paymentRow ? String(paymentRow.order_id) : null;
      }

      if (!orderId) {
        finalStatus = "ignored";
      } else {
        const { error: releaseError } = await admin.rpc(
          "release_order_reservation",
          {
            p_order_id: orderId,
            p_reason: "expired",
          }
        );
        if (releaseError) {
          throw new Error(
            `release_order_reservation RPC failed: ${releaseError.message}`
          );
        }
      }
    } else {
      // Ignore unhandled or intermediate events (e.g. single payment.failed retry inside active session)
      finalStatus = "ignored";
    }

    const { error: updateError } = await admin
      .from("webhook_events")
      .update({
        processing_status: finalStatus,
        processed_at: new Date().toISOString(),
        error_message: null,
      })
      .eq("event_id", eventId);

    if (updateError) {
      throw new Error(`Failed updating webhook status: ${updateError.message}`);
    }

    return NextResponse.json({ received: true, status: finalStatus }, { status: 200 });
  } catch (err) {
    await admin
      .from("webhook_events")
      .update({
        processing_status: "failed",
        error_message: err instanceof Error ? err.message : "Processing failed",
      })
      .eq("event_id", eventId);

    return NextResponse.json(
      { error: "Webhook processing error" },
      { status: 500 }
    );
  }
}
