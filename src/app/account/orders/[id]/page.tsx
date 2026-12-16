import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { VerifiedReviewForm } from "@/components/orders/VerifiedReviewForm";
import { requireAuth } from "@/features/auth/guards";
import { formatPhilippineDateTime } from "@/lib/datetime";
import { formatPhpFromCentavos } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";

interface AccountOrderDetailProps {
  params: Promise<{ id: string }>;
}

export default async function AccountOrderDetailPage({
  params,
}: AccountOrderDetailProps) {
  const { id } = await params;
  const profile = await requireAuth(`/account/orders/${id}`);

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    notFound();
  }

  const supabase = await createServerSupabaseClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_status, subtotal_centavos, shipping_fee_centavos, discount_centavos, total_centavos, courier_name, tracking_number, created_at"
    )
    .eq("id", id)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!order) {
    notFound();
  }

  const { data: items } = await supabase
    .from("order_items")
    .select(
      "id, product_id, product_name_snapshot, variant_title_snapshot, sku_snapshot, quantity, unit_price_centavos, line_total_centavos"
    )
    .eq("order_id", id);

  const orderRow = order as unknown as Record<string, unknown>;
  const itemRows =
    (items as unknown as Array<Record<string, unknown>>) ?? [];
  const isPaid = String(orderRow.payment_status) === "paid";

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/account/orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] text-gold-deep uppercase hover:underline"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to Order History
        </Link>
        <h1 className="mt-2 font-display text-fluid-h1 font-medium text-obsidian">
          Order {String(orderRow.order_number)}
        </h1>
        {orderRow.created_at ? (
          <p className="mt-1 text-xs text-taupe sm:text-sm">
            Placed on {formatPhilippineDateTime(String(orderRow.created_at))}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 rounded-md border border-sand bg-alabaster p-5 text-sm sm:grid-cols-3 sm:p-6">
        <div>
          <p className="text-xs tracking-[0.14em] text-taupe uppercase">
            Order Status
          </p>
          <p className="mt-1 font-medium text-obsidian uppercase">
            {String(orderRow.status).replaceAll("_", " ")}
          </p>
        </div>
        <div>
          <p className="text-xs tracking-[0.14em] text-taupe uppercase">
            Payment Status
          </p>
          <p className="mt-1 font-medium text-obsidian uppercase">
            {String(orderRow.payment_status).replaceAll("_", " ")}
          </p>
        </div>
        <div>
          <p className="text-xs tracking-[0.14em] text-taupe uppercase">
            Total Paid
          </p>
          <p className="price-php mt-1 font-semibold text-obsidian">
            {formatPhpFromCentavos(Number(orderRow.total_centavos))}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="font-serif text-xl font-medium text-obsidian">
          Purchased Pieces
        </h2>
        {itemRows.length === 0 ? (
          <p className="rounded-md border border-sand bg-alabaster p-6 text-sm text-taupe">
            No line items recorded for this order.
          </p>
        ) : (
          <div className="space-y-4">
            {itemRows.map((item) => (
              <div
                key={String(item.id)}
                className="rounded-md border border-sand bg-alabaster p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-obsidian">
                      {String(item.product_name_snapshot)}
                    </p>
                    <p className="text-xs text-taupe">
                      {String(item.variant_title_snapshot)} · SKU{" "}
                      {String(item.sku_snapshot)} · Qty {Number(item.quantity)}
                    </p>
                  </div>
                  <p className="price-php font-semibold text-obsidian">
                    {formatPhpFromCentavos(Number(item.line_total_centavos))}
                  </p>
                </div>

                {isPaid && item.product_id ? (
                  <VerifiedReviewForm
                    productId={String(item.product_id)}
                    productName={String(item.product_name_snapshot)}
                  />
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
