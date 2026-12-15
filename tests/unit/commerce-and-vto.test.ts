import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, it } from "node:test";
import { filterAndSortCatalogProducts } from "@/features/catalog/filter";
import {
  SAMPLE_PRODUCTS,
  SAMPLE_SHIPPING_ZONES,
} from "@/features/catalog/sample-catalog";
import {
  calculateCouponDiscountCentavos,
  calculateShippingFeeCentavos,
  computeOrderTotalsCentavos,
  getEligiblePayMongoChannels,
} from "@/features/checkout/pricing";
import {
  computeIncludedVatCentavos,
  formatPhpFromCentavos,
} from "@/lib/money";
import { verifyPayMongoWebhookSignature } from "@/lib/paymongo/webhook";
import { OneEuroFilter } from "@/lib/vto/positioning/smoothing";
import {
  solveBraceletPlacement,
  solveEarringPlacements,
  solveNecklacePlacement,
  solveRingPlacement,
} from "@/lib/vto/positioning/solvers";
import {
  DEFAULT_VTO_ADJUSTMENT,
  type NormalizedLandmark,
} from "@/lib/vto/types";

describe("PHP Money & VAT Accounting", () => {
  it("formats integer centavos into Philippine Pesos accurately", () => {
    assert.equal(formatPhpFromCentavos(12850000), "₱128,500.00");
    assert.equal(
      formatPhpFromCentavos(12850000, { trimZeroCentavos: true }),
      "₱128,500"
    );
    assert.equal(formatPhpFromCentavos(25050), "₱250.50");
  });

  it("extracts 12% VAT-inclusive component without floating-point drift", () => {
    assert.equal(computeIncludedVatCentavos(1120000), 120000);
  });

  it("computes free shipping thresholds, coupon caps, and PayMongo PH channel limits", () => {
    const ncr = SAMPLE_SHIPPING_ZONES[0]!;
    assert.equal(calculateShippingFeeCentavos(ncr, 1_000_000), 25_000);
    assert.equal(calculateShippingFeeCentavos(ncr, 2_000_000), 0);

    const discount = calculateCouponDiscountCentavos(12_850_000, {
      discountType: "percent",
      discountValue: 10,
      minOrderCentavos: 1_500_000,
      maxDiscountCentavos: 1_000_000,
    });
    assert.equal(discount, 1_000_000);

    const totals = computeOrderTotalsCentavos({
      subtotalCentavos: 12_850_000,
      shippingFeeCentavos: 0,
      discountCentavos: discount,
    });
    assert.equal(totals.totalCentavos, 11_850_000);

    // High-ticket > ₱100k disables GCash while keeping Visa/Mastercard & BillEase eligible
    const channels = getEligiblePayMongoChannels(12_850_000);
    assert.equal(channels.find((c) => c.id === "card")?.eligible, true);
    assert.equal(channels.find((c) => c.id === "gcash")?.eligible, false);
    assert.equal(channels.find((c) => c.id === "billease")?.eligible, true);
  });
});

describe("PayMongo HMAC-SHA256 Webhook Verification", () => {
  const secret = "whsk_test_secret_1234567890";
  const rawBody = JSON.stringify({
    data: {
      id: "evt_123",
      attributes: { type: "checkout_session.payment.paid" },
    },
  });
  const nowSec = 1_765_800_000;

  function sign(ts: number, body: string): string {
    return crypto
      .createHmac("sha256", secret)
      .update(`${ts}.${body}`, "utf8")
      .digest("hex");
  }

  it("accepts valid test signature in test mode and live signature in live mode", () => {
    const sig = sign(nowSec, rawBody);
    assert.equal(
      verifyPayMongoWebhookSignature({
        rawBody,
        signatureHeader: `t=${nowSec},te=${sig},li=`,
        webhookSecret: secret,
        mode: "test",
        nowSeconds: nowSec + 10,
      }).valid,
      true
    );

    assert.equal(
      verifyPayMongoWebhookSignature({
        rawBody,
        signatureHeader: `t=${nowSec},te=,li=${sig}`,
        webhookSecret: secret,
        mode: "live",
        nowSeconds: nowSec + 10,
      }).valid,
      true
    );
  });

  it("rejects test signature in live mode, tampered body, and expired replay window", () => {
    const sig = sign(nowSec, rawBody);
    assert.equal(
      verifyPayMongoWebhookSignature({
        rawBody,
        signatureHeader: `t=${nowSec},te=${sig},li=`,
        webhookSecret: secret,
        mode: "live",
        nowSeconds: nowSec + 5,
      }).valid,
      false
    );

    assert.equal(
      verifyPayMongoWebhookSignature({
        rawBody: `${rawBody} `,
        signatureHeader: `t=${nowSec},te=${sig},li=`,
        webhookSecret: secret,
        mode: "test",
        nowSeconds: nowSec + 5,
      }).valid,
      false
    );

    assert.equal(
      verifyPayMongoWebhookSignature({
        rawBody,
        signatureHeader: `t=${nowSec - 400},te=${sign(nowSec - 400, rawBody)},li=`,
        webhookSecret: secret,
        mode: "test",
        nowSeconds: nowSec,
      }).valid,
      false
    );
  });
});

describe("Catalog Filtering & Sorting", () => {
  it("filters by category, VTO availability, and sorts by PHP price", () => {
    const rings = filterAndSortCatalogProducts(SAMPLE_PRODUCTS, {
      category: "rings",
      sort: "price-asc",
    });
    assert.ok(rings.length >= 2);
    assert.ok(rings[0]!.basePriceCentavos <= rings[1]!.basePriceCentavos);

    const vtoOnly = filterAndSortCatalogProducts(SAMPLE_PRODUCTS, {
      vtoOnly: true,
    });
    assert.ok(vtoOnly.length > 0);
    assert.equal(
      vtoOnly.every((p) => p.isVtoEnabled),
      true
    );
  });
});

describe("Virtual Try-On Positioning Solvers & One Euro Filter", () => {
  it("computes bilateral earrings with head-yaw occlusion support", () => {
    const face: NormalizedLandmark[] = Array.from({ length: 478 }, () => ({
      x: 0.5,
      y: 0.5,
      z: 0,
    }));
    face[234] = { x: 0.34, y: 0.45 };
    face[454] = { x: 0.66, y: 0.45 };
    face[177] = { x: 0.35, y: 0.5 };
    face[401] = { x: 0.65, y: 0.5 };
    face[33] = { x: 0.42, y: 0.42 };
    face[263] = { x: 0.58, y: 0.42 };
    face[1] = { x: 0.5, y: 0.48 };

    const placements = solveEarringPlacements(
      face,
      {
        jewelryType: "earring",
        primaryAssetUrl: "/images/vto-earrings-drop.png",
        anchorX: 0.5,
        anchorY: 0.1,
        defaultScale: 1,
        physicalWidthMm: 14,
        rotationOffsetDeg: 0,
        offsetXNorm: 0,
        offsetYNorm: 0,
        bilateralMode: "pair_mirrored",
      },
      DEFAULT_VTO_ADJUSTMENT
    );
    assert.equal(placements.length, 2);
    assert.ok(placements[0]!.x < placements[1]!.x);
  });

  it("computes necklace, ring, and bracelet placements and stabilizes via One Euro Filter", () => {
    const pose: NormalizedLandmark[] = Array.from({ length: 33 }, () => ({
      x: 0.5,
      y: 0.5,
    }));
    pose[11] = { x: 0.3, y: 0.72 };
    pose[12] = { x: 0.7, y: 0.72 };

    const necklace = solveNecklacePlacement(
      { poseLandmarks: pose },
      {
        jewelryType: "necklace",
        primaryAssetUrl: "/images/vto-necklace-pearl.png",
        anchorX: 0.5,
        anchorY: 0.14,
        defaultScale: 1,
        physicalWidthMm: 145,
        rotationOffsetDeg: 0,
        offsetXNorm: 0,
        offsetYNorm: 0,
      },
      DEFAULT_VTO_ADJUSTMENT
    );
    assert.equal(necklace.length, 1);
    assert.ok(Math.abs(necklace[0]!.x - 0.5) < 0.01);

    const hand: NormalizedLandmark[] = Array.from({ length: 21 }, () => ({
      x: 0.5,
      y: 0.5,
    }));
    hand[0] = { x: 0.5, y: 0.85 };
    hand[5] = { x: 0.58, y: 0.58 };
    hand[9] = { x: 0.5, y: 0.55 };
    hand[13] = { x: 0.43, y: 0.57 };
    hand[14] = { x: 0.41, y: 0.44 };
    hand[17] = { x: 0.36, y: 0.62 };

    const ring = solveRingPlacement(
      hand,
      {
        jewelryType: "ring",
        primaryAssetUrl: "/images/vto-ring-solitaire.png",
        anchorX: 0.5,
        anchorY: 0.5,
        defaultScale: 1,
        physicalWidthMm: 18,
        rotationOffsetDeg: 0,
        offsetXNorm: 0,
        offsetYNorm: 0,
      },
      DEFAULT_VTO_ADJUSTMENT
    );
    assert.equal(ring.length, 1);

    const bracelet = solveBraceletPlacement(
      hand,
      {
        jewelryType: "bracelet",
        primaryAssetUrl: "/images/vto-bracelet-cuff.png",
        anchorX: 0.5,
        anchorY: 0.5,
        defaultScale: 1,
        physicalWidthMm: 62,
        rotationOffsetDeg: 0,
        offsetXNorm: 0,
        offsetYNorm: 0,
      },
      DEFAULT_VTO_ADJUSTMENT
    );
    assert.equal(bracelet.length, 1);

    const filter = new OneEuroFilter();
    const s1 = filter.filter(0.5, 0);
    const s2 = filter.filter(0.52, 16);
    assert.equal(s1, 0.5);
    assert.ok(s2 > 0.5 && s2 < 0.52);
  });
});
