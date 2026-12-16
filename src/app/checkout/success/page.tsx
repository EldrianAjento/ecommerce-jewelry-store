import crypto from "node:crypto";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { CheckoutSuccessClearCart } from "@/components/cart/CheckoutSuccessClearCart";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/features/auth/guards";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { formatPhpFromCentavos } from "@/lib/money";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

interface CheckoutSuccessProps {
  searchParams: Promise<{ order?: string; token?: string }>;
}

function timingSafeHexEquals(aHex: string, bHex: string): boolean {
  if (!/^[a-f0-9]+$/i.test(aHex) || !/^[a-f0-9]+$/i.test(bHex)) {
    return false;
  }
  const aBuf = Buffer.from(aHex, "hex");
  const bBuf = Buffer.from(bHex, "hex");
  if (aBuf.length === 0 || aBuf.length !== bBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

/**
 * Authoritative status view:
 * - NEVER marks an order paid from URL redirect params.
 * - Verifies ownership (authenticated user match, admin role, or timing-safe guest lookup token)
 *   before disclosing financial details from PostgreSQL.
 */
export default async function CheckoutSuccessPage({
  searchParams,
}: CheckoutSuccessProps) {
  const { order, token } = await searchParams;
  const profile = await getCurrentProfile();

  let orderStatus: string | null = null;
  let totalCentavos: number | null = null;
  let authorized = false;

  if (
    order &&
    isSupabaseClientEnvConfigured() &&
    getServerEnv().SUPABASE_SERVICE_ROLE_KEY
  ) {
    const admin = createAdminSupabaseClient();
    const { data } = await admin
      .from("orders")
      .select(
        "order_number, user_id, guest_lookup_token_hash, status, payment_status, total_centavos"
      )
      .eq("order_number", order)
      .maybeSingle();

    if (data) {
      const isOwner = Boolean(profile && data.user_id && profile.id === data.user_id);
      const isAdmin = profile?.role === "admin";
      let hasValidGuestToken = false;

      if (typeof token === "string" && token.length >= 16 && data.guest_lookup_token_hash) {
        const providedHash = crypto
          .createHash("sha256")
          .update(token)
          .digest("hex");
        hasValidGuestToken = timingSafeHexEquals(
          providedHash,
          String(data.guest_lookup_token_hash)
        );
      }

      if (isOwner || isAdmin || hasValidGuestToken) {
        authorized = true;
        orderStatus = String(data.payment_status);
        totalCentavos = Number(data.total_centavos);
      }
    }
  }

  const isPaid = authorized && orderStatus === "paid";
  const isFailedOrExpired =
    authorized &&
    (orderStatus === "failed" ||
      orderStatus === "expired" ||
      orderStatus === "requires_manual_refund");

  return (
    <div className="bg-ivory py-20">
      <CheckoutSuccessClearCart shouldClear={isPaid} />
      <Container className="max-w-xl text-center">
        <div className="rounded-md border border-sand bg-alabaster p-8 sm:p-10">
          <span
            className={`mx-auto mb-4 flex size-14 items-center justify-center rounded-full border ${
              isPaid
                ? "border-emerald/40 bg-emerald/10 text-emerald"
                : isFailedOrExpired
                  ? "border-burgundy/40 bg-burgundy/10 text-burgundy"
                  : "border-gold/50 bg-champagne text-gold-deep"
            }`}
          >
            {isPaid ? (
              <CheckCircle2 className="size-7" aria-hidden="true" />
            ) : isFailedOrExpired ? (
              <AlertCircle className="size-7" aria-hidden="true" />
            ) : (
              <Clock className="size-7" aria-hidden="true" />
            )}
          </span>

          <h1 className="font-display text-3xl font-medium text-obsidian sm:text-4xl">
            {isPaid
              ? "Payment Verified & Order Confirmed"
              : isFailedOrExpired
                ? "Payment Was Not Completed"
                : "Awaiting Server Webhook Confirmation"}
          </h1>

          {order && authorized ? (
            <p className="mt-3 font-mono text-sm text-gold-deep">
              Order Reference: {order}
            </p>
          ) : null}

          {authorized && totalCentavos !== null ? (
            <p className="price-php mt-1 text-base font-semibold text-obsidian">
              {formatPhpFromCentavos(totalCentavos)}
            </p>
          ) : null}

          <p className="mt-4 text-sm leading-relaxed text-taupe">
            {isPaid
              ? "PayMongo has confirmed your settlement via signed server webhook. Our KASÉRA team is now preparing your fine jewelry for insured courier dispatch."
              : isFailedOrExpired
                ? "This payment session expired or could not be settled. Any reserved inventory has been released, and you may retry checkout or contact KASÉRA concierge for assistance."
                : "Your return from PayMongo was received. For your protection, orders are finalized strictly upon verified PayMongo server webhook confirmation. Refresh shortly or track your order status below."}
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {profile ? (
              <Button asChild className="bg-obsidian text-ivory">
                <Link href="/account/orders">View Order History</Link>
              </Button>
            ) : (
              <Button asChild className="bg-obsidian text-ivory">
                <Link href="/orders/track">Track Your Order</Link>
              </Button>
            )}
            <Button
              asChild
              variant="outline"
              className="border-sand bg-ivory text-obsidian hover:bg-champagne"
            >
              <Link href="/shop">Continue Shopping</Link>
            </Button>
          </div>
        </div>
      </Container>
    </div>
  );
}
