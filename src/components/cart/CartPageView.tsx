"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { validateCouponAction } from "@/features/checkout/coupon-action";
import {
  calculateShippingFeeCentavos,
  computeOrderTotalsCentavos,
} from "@/features/checkout/pricing";
import { formatPhpFromCentavos } from "@/lib/money";
import type { ShippingZone } from "@/types/catalog";

interface CartPageViewProps {
  shippingZones: ShippingZone[];
}

export function CartPageView({ shippingZones }: CartPageViewProps) {
  const {
    items,
    subtotalCentavos,
    appliedCouponCode,
    discountCentavos,
    updateQuantity,
    removeFromCart,
    setAppliedCoupon,
  } = useStore();

  const [selectedZoneCode, setSelectedZoneCode] = useState(
    shippingZones[0]?.code ?? "METRO_MANILA"
  );
  const [couponInput, setCouponInput] = useState(appliedCouponCode ?? "");
  const [couponFeedback, setCouponFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const selectedZone =
    shippingZones.find((z) => z.code === selectedZoneCode) ?? shippingZones[0];

  const shippingFeeCentavos = selectedZone
    ? calculateShippingFeeCentavos(selectedZone, subtotalCentavos)
    : 0;

  const totals = computeOrderTotalsCentavos({
    subtotalCentavos,
    shippingFeeCentavos,
    discountCentavos,
  });

  async function handleApplyCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!couponInput.trim()) return;
    setApplyingCoupon(true);
    setCouponFeedback(null);

    try {
      const res = await validateCouponAction({
        code: couponInput.trim(),
        subtotalCentavos,
      });

      if (res.valid && res.code) {
        setAppliedCoupon(res.code, res.discountCentavos);
        setCouponFeedback({ type: "success", text: res.message });
      } else {
        setAppliedCoupon(null, 0);
        setCouponFeedback({ type: "error", text: res.message });
      }
    } finally {
      setApplyingCoupon(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-sand bg-alabaster px-6 py-20 text-center">
        <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full border border-sand bg-champagne/70 text-gold-deep">
          <ShoppingBag className="size-6" aria-hidden="true" />
        </span>
        <h2 className="font-serif text-3xl font-medium text-obsidian">
          Your Shopping Bag is Empty
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-taupe">
          Discover solid 18K gold, GIA-certified diamond, and South Sea pearl
          pieces crafted in our Manila atelier.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button asChild className="bg-obsidian text-ivory hover:bg-obsidian/90">
            <Link href="/shop">Explore Shop</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-gold/70 bg-ivory text-obsidian hover:bg-champagne"
          >
            <Link href="/viewer">Open Split Viewer</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,62%)_minmax(0,38%)] lg:items-start xl:gap-8">
      {/* Cart Line Items */}
      <div className="min-w-0 rounded-md border border-sand bg-alabaster p-5 sm:p-7">
        <ul className="divide-y divide-sand/80">
          {items.map((item) => (
            <li
              key={item.variantId}
              className="flex flex-col gap-4 py-5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
            >
              <Link
                href={`/products/${item.productSlug}`}
                className="relative size-28 shrink-0 overflow-hidden rounded-sm border border-sand bg-champagne/40"
              >
                <Image
                  src={item.imageUrl}
                  alt={item.productName}
                  fill
                  sizes="112px"
                  className="object-cover"
                />
              </Link>

              <div className="flex-1 space-y-1.5">
                <Link
                  href={`/products/${item.productSlug}`}
                  className="font-serif text-2xl font-medium text-obsidian hover:text-gold-deep"
                >
                  {item.productName}
                </Link>
                <p className="text-sm text-taupe">
                  {item.metalSummary} · {item.sizeLabel} ({item.variantTitle})
                </p>
                <p className="price-php text-sm text-taupe">
                  Unit price: {formatPhpFromCentavos(item.unitPriceCentavos)}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="inline-flex items-center rounded-sm border border-sand bg-ivory">
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(item.variantId, item.quantity - 1)
                    }
                    aria-label="Decrease quantity"
                    className="flex size-8 items-center justify-center text-obsidian hover:bg-champagne"
                  >
                    <Minus className="size-3.5" aria-hidden="true" />
                  </button>
                  <span className="price-php w-9 text-center text-xs font-semibold text-obsidian">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(item.variantId, item.quantity + 1)
                    }
                    disabled={item.quantity >= item.maxStock}
                    aria-label="Increase quantity"
                    className="flex size-8 items-center justify-center text-obsidian hover:bg-champagne disabled:opacity-40"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                  </button>
                </div>

                <p className="price-php min-w-28 text-right text-base font-semibold text-obsidian">
                  {formatPhpFromCentavos(item.unitPriceCentavos * item.quantity)}
                </p>

                <button
                  type="button"
                  onClick={() => removeFromCart(item.variantId)}
                  aria-label={`Remove ${item.productName}`}
                  className="rounded-sm p-1.5 text-taupe hover:bg-champagne hover:text-burgundy"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Order Summary + Shipping Estimate + Discount Code */}
      <aside className="min-w-0 space-y-5 rounded-md border border-sand bg-alabaster p-6 sm:p-7 lg:sticky lg:top-28">
        <h2 className="font-serif text-[36px] font-medium text-obsidian">
          Order Summary
        </h2>

        {/* Shipping Region Estimate */}
        <div className="space-y-2">
          <label
            htmlFor="cart-shipping-zone"
            className="text-[16.5px] font-medium tracking-wider text-taupe uppercase"
          >
            Estimate Insured Shipping
          </label>
          <select
            id="cart-shipping-zone"
            value={selectedZoneCode}
            onChange={(e) => setSelectedZoneCode(e.target.value)}
            className="h-12 w-full rounded-md border border-sand bg-ivory px-4 text-[18.5px] text-obsidian"
          >
            {shippingZones.map((zone) => (
              <option key={zone.code} value={zone.code}>
                {zone.name}
              </option>
            ))}
          </select>
        </div>

        {/* Discount Code */}
        <form onSubmit={handleApplyCoupon} className="space-y-2">
          <label
            htmlFor="cart-coupon"
            className="text-[16.5px] font-medium tracking-wider text-taupe uppercase"
          >
            Privilege / Discount Code
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-taupe"
                aria-hidden="true"
              />
              <Input
                id="cart-coupon"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="e.g. ATELIER10"
                className="h-11 border-sand bg-ivory pl-10 text-[18px] uppercase"
              />
            </div>
            <Button
              type="submit"
              variant="outline"
              disabled={applyingCoupon}
              className="h-11 border-gold/70 bg-champagne/40 px-4 text-[17.5px] text-obsidian hover:bg-champagne"
            >
              {applyingCoupon ? "..." : "Apply"}
            </Button>
          </div>

          {couponFeedback ? (
            <p
              role={couponFeedback.type === "error" ? "alert" : "status"}
              className={`flex items-center gap-1.5 text-xs ${
                couponFeedback.type === "success"
                  ? "text-emerald"
                  : "text-burgundy"
              }`}
            >
              {couponFeedback.type === "success" ? (
                <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
              ) : null}
              {couponFeedback.text}
            </p>
          ) : null}
        </form>

        <Separator className="bg-sand" />

        <dl className="space-y-3 text-[19px]">
          <div className="flex justify-between text-taupe">
            <dt>Subtotal</dt>
            <dd className="price-php font-medium text-obsidian">
              {formatPhpFromCentavos(totals.subtotalCentavos)}
            </dd>
          </div>
          <div className="flex justify-between text-taupe">
            <dt>Insured Shipping</dt>
            <dd className="price-php font-medium text-obsidian">
              {totals.shippingFeeCentavos === 0
                ? "Complimentary"
                : formatPhpFromCentavos(totals.shippingFeeCentavos)}
            </dd>
          </div>
          {totals.discountCentavos > 0 ? (
            <div className="flex justify-between text-emerald">
              <dt>Discount ({appliedCouponCode})</dt>
              <dd className="price-php font-medium">
                -{formatPhpFromCentavos(totals.discountCentavos)}
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between text-[17.5px] text-taupe">
            <dt>Included 12% VAT</dt>
            <dd className="price-php">
              {formatPhpFromCentavos(totals.vatIncludedCentavos)}
            </dd>
          </div>
          <Separator className="my-2 bg-sand" />
          <div className="flex justify-between text-[22px] font-semibold text-obsidian">
            <dt>Total (PHP)</dt>
            <dd className="price-php">
              {formatPhpFromCentavos(totals.totalCentavos)}
            </dd>
          </div>
        </dl>

        <Button
          asChild
          size="lg"
          className="h-[52px] w-full bg-obsidian text-[17.5px] font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90"
        >
          <Link href="/checkout">
            Proceed to Secure Checkout
            <ArrowRight className="ml-2 size-4" aria-hidden="true" />
          </Link>
        </Button>
      </aside>
    </div>
  );
}
