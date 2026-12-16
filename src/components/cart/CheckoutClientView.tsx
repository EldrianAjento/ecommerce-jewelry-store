"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { phAddressSchema } from "@/features/catalog/schemas";
import {
  calculateShippingFeeCentavos,
  computeOrderTotalsCentavos,
  getEligiblePayMongoChannels,
} from "@/features/checkout/pricing";
import { formatPhpFromCentavos } from "@/lib/money";
import type { ShippingZone } from "@/types/catalog";

interface CheckoutClientViewProps {
  shippingZones: ShippingZone[];
  defaultEmail?: string;
  defaultName?: string;
}

const FIELD_LABEL_CLASS =
  "text-sm leading-snug font-medium text-obsidian sm:text-base";

const FIELD_INPUT_CLASS =
  "h-11 w-full min-w-0 rounded-md border-sand bg-ivory px-3.5 text-sm text-obsidian placeholder:text-taupe/75 sm:h-12 sm:px-4 sm:text-base focus-visible:border-gold focus-visible:ring-gold/40";

function createCheckoutIdempotencyKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? `chk_${crypto.randomUUID()}`
    : `chk_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export function CheckoutClientView({
  shippingZones,
  defaultEmail = "",
  defaultName = "",
}: CheckoutClientViewProps) {
  const { items, subtotalCentavos, appliedCouponCode, discountCentavos } =
    useStore();

  const [zoneCode, setZoneCode] = useState(
    shippingZones[0]?.code ?? "METRO_MANILA"
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(createCheckoutIdempotencyKey());

  // Rotate idempotency key whenever the cart, shipping zone, or coupon changes
  // so an updated order payload can never collide with a previous checkout attempt.
  const payloadFingerprint = useMemo(
    () =>
      JSON.stringify({
        items: items.map((i) => [i.variantId, i.quantity, i.unitPriceCentavos]),
        zoneCode,
        appliedCouponCode,
      }),
    [items, zoneCode, appliedCouponCode]
  );

  const prevFingerprintRef = useRef(payloadFingerprint);
  useEffect(() => {
    if (prevFingerprintRef.current !== payloadFingerprint) {
      prevFingerprintRef.current = payloadFingerprint;
      idempotencyKeyRef.current = createCheckoutIdempotencyKey();
    }
  }, [payloadFingerprint]);

  const selectedZone =
    shippingZones.find((z) => z.code === zoneCode) ?? shippingZones[0];

  const shippingFeeCentavos = selectedZone
    ? calculateShippingFeeCentavos(selectedZone, subtotalCentavos)
    : 0;

  const totals = computeOrderTotalsCentavos({
    subtotalCentavos,
    shippingFeeCentavos,
    discountCentavos,
  });

  const payMongoChannels = useMemo(
    () => getEligiblePayMongoChannels(totals.totalCentavos),
    [totals.totalCentavos]
  );

  const totalItemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  async function handleCheckoutSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (items.length === 0) {
      setErrorMessage("Your shopping bag is empty.");
      return;
    }

    if (!selectedZone) {
      setErrorMessage(
        "Shipping zones are currently unavailable. Please refresh or contact KASÉRA concierge."
      );
      return;
    }

    const fd = new FormData(event.currentTarget);
    const addressInput = {
      recipientName: String(fd.get("recipientName") ?? ""),
      email: String(fd.get("email") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      streetLine1: String(fd.get("streetLine1") ?? ""),
      streetLine2: String(fd.get("streetLine2") ?? ""),
      barangay: String(fd.get("barangay") ?? ""),
      cityMunicipality: String(fd.get("cityMunicipality") ?? ""),
      province: String(fd.get("province") ?? ""),
      region: String(fd.get("region") ?? selectedZone?.name ?? "NCR"),
      postalCode: String(fd.get("postalCode") ?? ""),
      customerNotes: String(fd.get("customerNotes") ?? ""),
    };

    const validatedAddress = phAddressSchema.safeParse(addressInput);
    if (!validatedAddress.success) {
      setErrorMessage(
        validatedAddress.error.issues[0]?.message ??
          "Please verify all Philippine shipping address fields."
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/checkout/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({
            variantId: i.variantId,
            quantity: i.quantity,
          })),
          shippingZoneCode: zoneCode,
          shippingMethod: selectedZone?.name ?? "Insured Standard Courier",
          address: validatedAddress.data,
          couponCode: appliedCouponCode,
          idempotencyKey: idempotencyKeyRef.current,
        }),
      });

      const data = (await response.json()) as {
        checkoutUrl?: string;
        error?: string;
        code?: string;
      };

      if (!response.ok || !data.checkoutUrl) {
        if (response.status >= 400) {
          // Rotate key after a rejected or rolled-back attempt so retries start clean
          idempotencyKeyRef.current = createCheckoutIdempotencyKey();
        }
        setErrorMessage(
          data.error ?? "Unable to initiate PayMongo Checkout Session."
        );
        return;
      }

      window.location.href = data.checkoutUrl;
    } catch {
      setErrorMessage(
        "Network error contacting checkout server. Please retry."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-sand bg-alabaster px-5 py-14 text-center sm:px-6 sm:py-16">
        <p className="font-serif text-fluid-h2 text-obsidian">
          Your shopping bag is empty
        </p>
        <p className="mt-2 text-sm leading-relaxed text-taupe sm:text-base">
          Add fine jewelry to your bag before proceeding to PayMongo checkout.
        </p>
        <Button
          asChild
          size="lg"
          className="mt-6 w-full bg-obsidian px-6 text-xs tracking-[0.16em] text-ivory uppercase hover:bg-obsidian/90 sm:w-auto sm:text-sm"
        >
          <Link href="/shop">Return to Shop</Link>
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleCheckoutSubmit}
      className="grid grid-cols-1 items-start gap-6 md:grid-cols-[minmax(0,58%)_minmax(0,42%)] lg:grid-cols-[minmax(0,61%)_minmax(0,39%)] lg:gap-7"
    >
      {/* Left Column (~61% desktop / ~58% tablet; first on mobile): Shipping & Payment */}
      <div className="min-w-0 space-y-5 sm:space-y-6">
        <section
          aria-labelledby="checkout-shipping-heading"
          className="space-y-5 rounded-md border border-sand bg-alabaster p-4 sm:p-6 lg:p-8"
        >
          <div className="border-b border-sand/80 pb-3.5 sm:pb-4">
            <h2
              id="checkout-shipping-heading"
              className="font-serif text-fluid-h3 font-medium text-obsidian"
            >
              1. Contact &amp; Philippine Shipping Address
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-taupe sm:text-sm">
              All orders require a recipient signature and valid ID upon insured
              courier handoff.
            </p>
          </div>

          <div className="space-y-4 sm:space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
              <div className="space-y-1.5">
                <Label htmlFor="chk-name" className={FIELD_LABEL_CLASS}>
                  Recipient Full Name
                </Label>
                <Input
                  id="chk-name"
                  name="recipientName"
                  required
                  defaultValue={defaultName}
                  placeholder="Clara Santos"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="chk-email" className={FIELD_LABEL_CLASS}>
                  Email Address
                </Label>
                <Input
                  id="chk-email"
                  name="email"
                  type="email"
                  required
                  defaultValue={defaultEmail}
                  placeholder="clara@example.ph"
                  className={FIELD_INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
              <div className="space-y-1.5">
                <Label htmlFor="chk-phone" className={FIELD_LABEL_CLASS}>
                  Philippine Mobile Number
                </Label>
                <Input
                  id="chk-phone"
                  name="phone"
                  type="tel"
                  required
                  placeholder="+639171234567"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="chk-zone" className={FIELD_LABEL_CLASS}>
                  Shipping Region / Method
                </Label>
                <select
                  id="chk-zone"
                  value={zoneCode}
                  onChange={(e) => setZoneCode(e.target.value)}
                  className="h-11 w-full min-w-0 rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-gold focus-visible:ring-[3px] focus-visible:ring-gold/40 sm:h-12 sm:px-4 sm:text-base"
                >
                  {shippingZones.map((zone) => (
                    <option key={zone.code} value={zone.code}>
                      {zone.name} ({zone.estimatedDaysMin}–
                      {zone.estimatedDaysMax} days)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Full-width Street Address */}
            <div className="space-y-1.5">
              <Label htmlFor="chk-street1" className={FIELD_LABEL_CLASS}>
                Street Address / House or Building
              </Label>
              <Input
                id="chk-street1"
                name="streetLine1"
                required
                placeholder="Unit 14B, One Rockwell West Tower"
                className={FIELD_INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
              <div className="space-y-1.5">
                <Label htmlFor="chk-street2" className={FIELD_LABEL_CLASS}>
                  Subdivision / Landmark (Optional)
                </Label>
                <Input
                  id="chk-street2"
                  name="streetLine2"
                  placeholder="Rockwell Center"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="chk-barangay" className={FIELD_LABEL_CLASS}>
                  Barangay
                </Label>
                <Input
                  id="chk-barangay"
                  name="barangay"
                  required
                  placeholder="Poblacion"
                  className={FIELD_INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="chk-city" className={FIELD_LABEL_CLASS}>
                  City / Municipality
                </Label>
                <Input
                  id="chk-city"
                  name="cityMunicipality"
                  required
                  placeholder="Makati City"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="chk-province" className={FIELD_LABEL_CLASS}>
                  Province
                </Label>
                <Input
                  id="chk-province"
                  name="province"
                  required
                  placeholder="Metro Manila"
                  className={FIELD_INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                <Label htmlFor="chk-postal" className={FIELD_LABEL_CLASS}>
                  4-Digit Postal Code
                </Label>
                <Input
                  id="chk-postal"
                  name="postalCode"
                  required
                  maxLength={4}
                  placeholder="1200"
                  className={FIELD_INPUT_CLASS}
                />
              </div>
            </div>

            <input
              type="hidden"
              name="region"
              value={selectedZone?.code ?? "METRO_MANILA"}
            />

            {/* Full-width Delivery / Gift Notes */}
            <div className="space-y-1.5">
              <Label htmlFor="chk-notes" className={FIELD_LABEL_CLASS}>
                Delivery / Gift Notes (Optional)
              </Label>
              <Textarea
                id="chk-notes"
                name="customerNotes"
                rows={3}
                placeholder="Complimentary handwritten gift card message or condo lobby instructions..."
                className="min-h-24 w-full rounded-md border-sand bg-ivory px-3.5 py-2.5 text-sm leading-relaxed text-obsidian placeholder:text-taupe/75 focus-visible:border-gold focus-visible:ring-gold/40 sm:px-4 sm:py-3 sm:text-base"
              />
            </div>
          </div>
        </section>

        {/* Payment Methods Preview (PayMongo Hosted Checkout) */}
        <section
          aria-labelledby="checkout-payment-heading"
          className="space-y-4 rounded-md border border-sand bg-alabaster p-4 sm:space-y-5 sm:p-6 lg:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-sand/80 pb-3.5 sm:pb-4">
            <h2
              id="checkout-payment-heading"
              className="font-serif text-fluid-h3 font-medium text-obsidian"
            >
              2. PayMongo Secured Payment Channels
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald/25 bg-emerald/5 px-3 py-1 text-xs font-medium text-emerald">
              <Lock className="size-3.5" aria-hidden="true" />
              PCI-DSS SAQ-A
            </span>
          </div>

          <p className="text-xs leading-relaxed text-taupe sm:text-sm">
            You will be redirected to PayMongo&apos;s encrypted hosted checkout
            to select your preferred Philippine payment channel. KASÉRA — Fine Jewelry
            never collects or stores payment card numbers or e-wallet PINs.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {payMongoChannels.map((ch) => (
              <div
                key={ch.id}
                className={`rounded-md border p-3.5 transition-colors sm:p-4 ${
                  ch.eligible
                    ? "border-sand bg-ivory"
                    : "border-sand/70 bg-champagne/35 opacity-70"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-sm font-medium text-obsidian sm:text-base">
                  <span className="inline-flex items-center gap-2">
                    <CreditCard
                      className="size-4 shrink-0 text-gold-deep"
                      aria-hidden="true"
                    />
                    {ch.label}
                  </span>
                  {ch.eligible ? (
                    <CheckCircle2
                      className="size-4 shrink-0 text-emerald"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-taupe sm:text-sm">
                  {ch.eligible ? ch.description : ch.reason}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Right Column (~39% desktop / ~42% tablet; below form on mobile): Sticky Summary */}
      <aside
        aria-labelledby="checkout-summary-heading"
        className="min-w-0 space-y-4 rounded-md border border-sand bg-alabaster p-4 sm:space-y-5 sm:p-6 lg:sticky lg:top-28 lg:p-7"
      >
        <div className="flex items-baseline justify-between gap-2 border-b border-sand/80 pb-3.5 sm:pb-4">
          <h2
            id="checkout-summary-heading"
            className="font-serif text-fluid-h3 font-medium text-obsidian"
          >
            Order Summary
          </h2>
          <span className="text-xs font-medium text-taupe sm:text-sm">
            {totalItemCount} {totalItemCount === 1 ? "item" : "items"}
          </span>
        </div>

        <ul className="max-h-80 divide-y divide-sand/75 overflow-y-auto pr-1 sm:max-h-96">
          {items.map((item) => (
            <li
              key={item.variantId}
              className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0 sm:gap-4 sm:py-4"
            >
              <div className="relative size-16 shrink-0 overflow-hidden rounded-md border border-sand bg-champagne/40 sm:size-20">
                <Image
                  src={item.imageUrl}
                  alt={item.productName}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="line-clamp-2 font-serif text-base leading-snug font-medium text-obsidian sm:text-lg">
                  {item.productName}
                </p>
                <p className="truncate text-xs leading-snug text-taupe sm:text-sm">
                  {item.variantTitle}
                </p>
                <p className="text-xs font-medium text-taupe">
                  Qty {item.quantity}
                </p>
              </div>

              <p className="price-php shrink-0 pt-0.5 text-sm font-semibold text-obsidian sm:text-base">
                {formatPhpFromCentavos(item.unitPriceCentavos * item.quantity)}
              </p>
            </li>
          ))}
        </ul>

        <Separator className="bg-sand" />

        <dl className="space-y-2.5 text-sm sm:space-y-3 sm:text-base">
          <div className="flex items-center justify-between gap-3 text-taupe">
            <dt>Subtotal</dt>
            <dd className="price-php font-medium text-obsidian">
              {formatPhpFromCentavos(totals.subtotalCentavos)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 text-taupe">
            <dt className="inline-flex items-center gap-1.5">
              <Truck
                className="size-4 shrink-0 text-gold-deep"
                aria-hidden="true"
              />
              <span>Insured Courier</span>
            </dt>
            <dd
              className={`price-php font-medium ${
                totals.shippingFeeCentavos === 0
                  ? "text-emerald"
                  : "text-obsidian"
              }`}
            >
              {totals.shippingFeeCentavos === 0
                ? "Complimentary"
                : formatPhpFromCentavos(totals.shippingFeeCentavos)}
            </dd>
          </div>

          {totals.discountCentavos > 0 ? (
            <div className="flex items-center justify-between gap-3 text-emerald">
              <dt>Privilege ({appliedCouponCode})</dt>
              <dd className="price-php font-medium">
                -{formatPhpFromCentavos(totals.discountCentavos)}
              </dd>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3 border-t border-sand/60 pt-2.5 text-xs text-taupe sm:text-sm">
            <dt>Included 12% VAT</dt>
            <dd className="price-php">
              {formatPhpFromCentavos(totals.vatIncludedCentavos)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-md border border-sand bg-champagne/55 px-3.5 py-3 text-base font-semibold text-obsidian sm:px-4 sm:py-3.5 sm:text-lg">
            <dt>Total Due (PHP)</dt>
            <dd className="price-php">
              {formatPhpFromCentavos(totals.totalCentavos)}
            </dd>
          </div>
        </dl>

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-burgundy/40 bg-burgundy/5 p-3.5 text-xs leading-relaxed text-burgundy sm:text-sm"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <Button
          type="submit"
          size="lg"
          disabled={submitting}
          className="h-12 w-full bg-obsidian px-4 text-xs font-medium tracking-[0.12em] text-ivory uppercase transition-colors hover:bg-obsidian/90 sm:h-[52px] sm:px-6 sm:text-sm"
        >
          <Lock className="mr-2 size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {submitting
              ? "Connecting PayMongo..."
              : `Pay ${formatPhpFromCentavos(totals.totalCentavos)} via PayMongo`}
          </span>
        </Button>

        <div className="flex items-start gap-2.5 rounded-md border border-sand/80 bg-ivory px-3.5 py-3 text-xs leading-relaxed text-taupe sm:px-4 sm:py-3.5">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-gold-deep"
            aria-hidden="true"
          />
          <p>
            Totals are recomputed server-side from PostgreSQL. Inventory is
            reserved for 20 minutes while PayMongo verifies payment via signed
            webhook.
          </p>
        </div>
      </aside>
    </form>
  );
}
