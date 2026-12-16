import Link from "next/link";
import { CheckCircle2, Clock } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { formatPhpFromCentavos } from "@/lib/money";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

interface CheckoutSuccessProps {
  searchParams: Promise<{ order?: string }>;
}

/**
 * Authoritative status view: NEVER marks an order paid from URL redirect params.
 * Reads verified order payment_status directly from PostgreSQL (updated by `/api/webhooks/paymongo`).
 */
export default async function CheckoutSuccessPage({
  searchParams,
}: CheckoutSuccessProps) {
  const { order } = await searchParams;
  let orderStatus: string | null = null;
  let totalCentavos: number | null = null;

  if (order && isSupabaseClientEnvConfigured() && getServerEnv().SUPABASE_SERVICE_ROLE_KEY) {
    const admin = createAdminSupabaseClient();
    const { data } = await admin
      .from("orders")
      .select("order_number, status, payment_status, total_centavos")
      .eq("order_number", order)
      .single();

    if (data) {
      orderStatus = String(data.payment_status);
      totalCentavos = Number(data.total_centavos);
    }
  }

  const isPaid = orderStatus === "paid";

  return (
    <div className="bg-ivory py-20">
      <Container className="max-w-xl text-center">
        <div className="rounded-md border border-sand bg-alabaster p-8 sm:p-10">
          <span
            className={`mx-auto mb-4 flex size-14 items-center justify-center rounded-full border ${
              isPaid
                ? "border-emerald/40 bg-emerald/10 text-emerald"
                : "border-gold/50 bg-champagne text-gold-deep"
            }`}
          >
            {isPaid ? (
              <CheckCircle2 className="size-7" aria-hidden="true" />
            ) : (
              <Clock className="size-7" aria-hidden="true" />
            )}
          </span>

          <h1 className="font-display text-3xl font-medium text-obsidian sm:text-4xl">
            {isPaid ? "Payment Verified & Order Confirmed" : "Awaiting Server Webhook Confirmation"}
          </h1>

          {order ? (
            <p className="mt-3 font-mono text-sm text-gold-deep">
              Order Reference: {order}
            </p>
          ) : null}

          {totalCentavos !== null ? (
            <p className="price-php mt-1 text-base font-semibold text-obsidian">
              {formatPhpFromCentavos(totalCentavos)}
            </p>
          ) : null}

          <p className="mt-4 text-sm leading-relaxed text-taupe">
            {isPaid
              ? "PayMongo has confirmed your settlement via signed server webhook. Our Makati KASÉRA team is now preparing your fine jewelry for insured courier dispatch."
              : "Your return from PayMongo was received. For your protection, orders are finalized strictly upon verified PayMongo server webhook confirmation. Refresh shortly or track your order status below."}
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild className="bg-obsidian text-ivory">
              <Link href="/account/orders">View Order History</Link>
            </Button>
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
