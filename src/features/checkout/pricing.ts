import { computeIncludedVatCentavos } from "@/lib/money";
import type { ShippingZone } from "@/types/catalog";

export type PayMongoChannel =
  | "card"
  | "gcash"
  | "paymaya"
  | "grab_pay"
  | "qrph"
  | "dob"
  | "billease";

export interface PayMongoChannelInfo {
  id: PayMongoChannel;
  label: string;
  description: string;
  eligible: boolean;
  reason?: string;
}

const EWALLET_CAP_CENTAVOS = 10_000_000; // ₱100,000.00 typical PH e-wallet single transaction cap
const BILLEASE_MIN_CENTAVOS = 10_000; // ₱100.00
const BILLEASE_MAX_CENTAVOS = 15_000_000; // ₱150,000.00
const CARD_MAX_CENTAVOS = 1_000_000_000; // ₱10,000,000.00

export function calculateShippingFeeCentavos(
  zone: ShippingZone,
  subtotalCentavos: number
): number {
  if (subtotalCentavos <= 0) return 0;
  if (
    zone.freeShippingThresholdCentavos !== null &&
    subtotalCentavos >= zone.freeShippingThresholdCentavos
  ) {
    return 0;
  }
  return zone.flatRateCentavos;
}

export function calculateCouponDiscountCentavos(
  subtotalCentavos: number,
  coupon: {
    discountType: "percent" | "fixed_centavos";
    discountValue: number;
    minOrderCentavos: number;
    maxDiscountCentavos: number | null;
  }
): number {
  if (subtotalCentavos < coupon.minOrderCentavos) {
    return 0;
  }

  let rawDiscount =
    coupon.discountType === "percent"
      ? Math.round((subtotalCentavos * coupon.discountValue) / 100)
      : coupon.discountValue;

  if (coupon.maxDiscountCentavos !== null) {
    rawDiscount = Math.min(rawDiscount, coupon.maxDiscountCentavos);
  }

  return Math.min(subtotalCentavos, Math.max(0, rawDiscount));
}

export function computeOrderTotalsCentavos(params: {
  subtotalCentavos: number;
  shippingFeeCentavos: number;
  discountCentavos: number;
}) {
  const clampedDiscount = Math.min(
    params.subtotalCentavos,
    Math.max(0, params.discountCentavos)
  );
  const totalCentavos =
    params.subtotalCentavos + params.shippingFeeCentavos - clampedDiscount;
  const vatIncludedCentavos = computeIncludedVatCentavos(totalCentavos);

  return {
    subtotalCentavos: params.subtotalCentavos,
    shippingFeeCentavos: params.shippingFeeCentavos,
    discountCentavos: clampedDiscount,
    vatIncludedCentavos,
    totalCentavos,
  };
}

/**
 * Dynamically filters Philippine PayMongo channels based on order total in integer centavos.
 */
export function getEligiblePayMongoChannels(
  totalCentavos: number
): PayMongoChannelInfo[] {
  const belowMinimumReason =
    totalCentavos < 100 ? "Minimum order of ₱1.00 required" : undefined;

  return [
    {
      id: "card",
      label: "Visa / Mastercard",
      description: "Local & international credit/debit cards (3DS protected)",
      eligible: totalCentavos >= 100 && totalCentavos <= CARD_MAX_CENTAVOS,
      reason:
        belowMinimumReason ??
        (totalCentavos > CARD_MAX_CENTAVOS
          ? "Exceeds single-card limit — contact concierge for bank wire"
          : undefined),
    },
    {
      id: "gcash",
      label: "GCash",
      description: "Instant Philippine e-wallet checkout",
      eligible: totalCentavos >= 100 && totalCentavos <= EWALLET_CAP_CENTAVOS,
      reason:
        belowMinimumReason ??
        (totalCentavos > EWALLET_CAP_CENTAVOS
          ? "Available for orders up to ₱100,000.00"
          : undefined),
    },
    {
      id: "paymaya",
      label: "Maya",
      description: "Maya wallet & QR checkout",
      eligible: totalCentavos >= 100 && totalCentavos <= EWALLET_CAP_CENTAVOS,
      reason:
        belowMinimumReason ??
        (totalCentavos > EWALLET_CAP_CENTAVOS
          ? "Available for orders up to ₱100,000.00"
          : undefined),
    },
    {
      id: "qrph",
      label: "QR Ph",
      description: "Scan with BPI, BDO, UnionBank, Metrobank, GoTyme & more",
      eligible: totalCentavos >= 100 && totalCentavos <= EWALLET_CAP_CENTAVOS,
      reason:
        belowMinimumReason ??
        (totalCentavos > EWALLET_CAP_CENTAVOS
          ? "Available for orders up to ₱100,000.00"
          : undefined),
    },
    {
      id: "dob",
      label: "Direct Online Banking",
      description: "BPI & UnionBank direct bank debit",
      eligible: totalCentavos >= 100 && totalCentavos <= 50_000_000,
      reason:
        belowMinimumReason ??
        (totalCentavos > 50_000_000
          ? "Available for orders up to ₱500,000.00"
          : undefined),
    },
    {
      id: "grab_pay",
      label: "GrabPay",
      description: "Philippine GrabPay wallet",
      eligible: totalCentavos >= 100 && totalCentavos <= EWALLET_CAP_CENTAVOS,
      reason:
        belowMinimumReason ??
        (totalCentavos > EWALLET_CAP_CENTAVOS
          ? "Available for orders up to ₱100,000.00"
          : undefined),
    },
    {
      id: "billease",
      label: "BillEase Installments",
      description: "Flexible monthly installments (₱100 – ₱150,000)",
      eligible:
        totalCentavos >= BILLEASE_MIN_CENTAVOS &&
        totalCentavos <= BILLEASE_MAX_CENTAVOS,
      reason:
        totalCentavos < BILLEASE_MIN_CENTAVOS
          ? "Minimum order of ₱100.00 required"
          : totalCentavos > BILLEASE_MAX_CENTAVOS
            ? "Available for orders up to ₱150,000.00"
            : undefined,
    },
  ];
}
