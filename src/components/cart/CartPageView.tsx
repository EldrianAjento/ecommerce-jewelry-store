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
import { normalizeShippingZoneCode } from "@/features/account/types";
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
    shippingZoneCode,
    setShippingZoneCode,
    updateQuantity,
    removeFromCart,
    setAppliedCoupon,
  } = useStore();

  const [couponInput, setCouponInput] = useState(appliedCouponCode ?? "");
  const [couponFeedback, setCouponFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const selectedZone =
    shippingZones.find((z) => z.code === shippingZoneCode) ?? shippingZones[0];
  const activeZoneCode = selectedZone?.code ?? shippingZoneCode;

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
    } catch {
      setCouponFeedback({
        type: "error",
        text: "Unable to verify discount code right now. Please try again.",
      });
    } finally {
      setApplyingCoupon(false);
    }
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null, 0);
    setCouponInput("");
    setCouponFeedback(null);
  }

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-sand bg-alabaster px-5 py-16 text-center sm:px-6 sm:py-20">
        <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full border border-sand bg-champagne/70 text-gold-deep">
          <ShoppingBag className="size-6" aria-hidden="true" />
        </span>
        <h2 className="font-serif text-fluid-h2 font-medium text-obsidian">
          Your Shopping Bag is Empty
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-taupe sm:text-base">
          Discover solid 18K gold, GIA-certified diamond, and South Sea pearl
          pieces crafted by KASÉRA — Fine Jewelry.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild className="w-full bg-obsidian text-ivory hover:bg-obsidian/90 sm:w-auto">
            <Link href="/shop">Explore Shop</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="w-full border-gold/70 bg-ivory text-obsidian hover:bg-champagne sm:w-auto"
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
      <div className="min-w-0 rounded-md border border-sand bg-alabaster p-4 sm:p-6 lg:p-7">
        <ul className="divide-y divide-sand/80">
          {items.map((item) => (
            <li
              key={item.variantId}
              className="flex flex-col gap-3.5 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:gap-4 sm:py-5"
            >
              <div className="flex items-start gap-3.5 sm:contents">
                <Link
                  href={`/products/${item.productSlug}`}
                  className="relative size-20 shrink-0 overflow-hidden rounded-sm border border-sand bg-champagne/40 sm:size-24"
                >
                  <Image
                    src={item.imageUrl}
                    alt={item.productName}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                </Link>

                <div className="min-w-0 flex-1 space-y-1">
                  <Link
                    href={`/products/${item.productSlug}`}
                    className="line-clamp-2 font-serif text-lg font-medium text-obsidian hover:text-gold-deep sm:text-xl"
                  >
                    {item.productName}
                  </Link>
                  <p className="text-xs text-taupe sm:text-sm">
                    {item.metalSummary} · {item.sizeLabel} ({item.variantTitle})
                  </p>
                  <p className="price-php text-xs text-taupe sm:text-sm">
                    Unit price: {formatPhpFromCentavos(item.unitPriceCentavos)}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <div className="inline-flex items-center rounded-sm border border-sand bg-ivory">
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(item.variantId, item.quantity - 1)
                    }
                    aria-label={`Decrease quantity for ${item.productName}`}
                    className="flex size-9 items-center justify-center text-obsidian hover:bg-champagne"
                  >
                    <Minus className="size-3.5" aria-hidden="true" />
                  </button>
                  <span className="price-php w-9 text-center text-sm font-semibold text-obsidian">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(item.variantId, item.quantity + 1)
                    }
                    disabled={item.quantity >= Math.min(item.maxStock, 20)}
                    aria-label={`Increase quantity for ${item.productName}`}
                    className="flex size-9 items-center justify-center text-obsidian hover:bg-champagne disabled:opacity-40"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                  </button>
                </div>

                <p className="price-php min-w-24 text-right text-sm font-semibold text-obsidian sm:text-base">
                  {formatPhpFromCentavos(item.unitPriceCentavos * item.quantity)}
                </p>

                <button
                  type="button"
                  onClick={() => removeFromCart(item.variantId)}
                  aria-label={`Remove ${item.productName}`}
                  className="rounded-sm p-2 text-taupe hover:bg-champagne hover:text-burgundy"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Order Summary + Shipping Estimate + Discount Code */}
      <aside className="min-w-0 space-y-5 rounded-md border border-sand bg-alabaster p-4 sm:p-6 lg:sticky lg:top-28 lg:p-7">
        <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
          Order Summary
        </h2>

        {/* Shipping Region Estimate */}
        <div className="space-y-1.5">
          <label
            htmlFor="cart-shipping-zone"
            className="text-xs font-medium tracking-wider text-taupe uppercase"
          >
            Estimate Insured Shipping
          </label>
          <select
            id="cart-shipping-zone"
            value={activeZoneCode}
            onChange={(e) =>
              setShippingZoneCode(normalizeShippingZoneCode(e.target.value))
            }
            className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-gold focus-visible:ring-[3px] focus-visible:ring-gold/40 sm:h-12 sm:text-base"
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
            className="text-xs font-medium tracking-wider text-taupe uppercase"
          >
            Privilege / Discount Code
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-taupe"
                aria-hidden="true"
              />
              <Input
                id="cart-coupon"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="e.g. ATELIER10"
                className="h-11 border-sand bg-ivory pl-9 text-sm uppercase"
              />
            </div>
            <Button
              type="submit"
              variant="outline"
              disabled={applyingCoupon}
              className="h-11 border-gold/70 bg-champagne/40 px-4 text-sm text-obsidian hover:bg-champagne"
            >
              {applyingCoupon ? "..." : "Apply"}
            </Button>
            {appliedCouponCode ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleRemoveCoupon}
                className="h-11 border-sand bg-ivory px-3 text-xs text-taupe hover:text-burgundy"
              >
                Remove
              </Button>
            ) : null}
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

        <dl className="space-y-2.5 text-sm sm:space-y-3 sm:text-base">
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
          <div className="flex justify-between text-xs text-taupe sm:text-sm">
            <dt>Included 12% VAT</dt>
            <dd className="price-php">
              {formatPhpFromCentavos(totals.vatIncludedCentavos)}
            </dd>
          </div>
          <Separator className="my-2 bg-sand" />
          <div className="flex justify-between text-base font-semibold text-obsidian sm:text-lg">
            <dt>Total (PHP)</dt>
            <dd className="price-php">
              {formatPhpFromCentavos(totals.totalCentavos)}
            </dd>
          </div>
        </dl>

        <Button
          asChild
          size="lg"
          className="h-12 w-full bg-obsidian text-xs font-medium tracking-[0.14em] text-ivory uppercase hover:bg-obsidian/90 sm:text-sm"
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
