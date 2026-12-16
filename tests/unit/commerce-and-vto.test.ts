import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { filterAndSortCatalogProducts } from "@/features/catalog/filter";
import {
  SAMPLE_PRODUCTS,
  SAMPLE_SHIPPING_ZONES,
  SAMPLE_VTO_PRESET_MODELS,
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
import { OneEuroFilter, TransformSmoother } from "@/lib/vto/positioning/smoothing";
import {
  buildManualFallbackPlacement,
  solveBraceletPlacement,
  solveEarringPlacements,
  solveNecklacePlacement,
  solvePresetModelPlacements,
  solveRingPlacement,
} from "@/lib/vto/positioning/solvers";
import { computeCylindricalSlices } from "@/lib/vto/renderer/canvas2d";
import {
  analyzeSceneLightingFromPixels,
  lerpSceneLighting,
} from "@/lib/vto/renderer/lighting";
import { analyzeSkinOcclusionFromPixels } from "@/lib/vto/renderer/occlusion";
import {
  DEFAULT_VTO_ADJUSTMENT,
  type NormalizedLandmark,
  type RingFinger,
  type VtoAssetConfig,
} from "@/lib/vto/types";

function makeFaceLandmarks(overrides?: Partial<Record<number, NormalizedLandmark>>): NormalizedLandmark[] {
  const face: NormalizedLandmark[] = Array.from({ length: 478 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));
  // Standard centered front-facing portrait landmarks
  face[234] = { x: 0.34, y: 0.44, z: 0.02 }; // left tragion
  face[454] = { x: 0.66, y: 0.44, z: 0.02 }; // right tragion
  face[93] = { x: 0.345, y: 0.465, z: 0.02 }; // left mid-ear
  face[323] = { x: 0.655, y: 0.465, z: 0.02 }; // right mid-ear
  face[132] = { x: 0.352, y: 0.495, z: 0.02 }; // left lobe
  face[361] = { x: 0.648, y: 0.495, z: 0.02 }; // right lobe
  face[177] = { x: 0.355, y: 0.5, z: 0.02 };
  face[401] = { x: 0.645, y: 0.5, z: 0.02 };
  face[172] = { x: 0.38, y: 0.56, z: 0 }; // left jaw
  face[397] = { x: 0.62, y: 0.56, z: 0 }; // right jaw
  face[152] = { x: 0.5, y: 0.62, z: -0.02 }; // chin
  face[33] = { x: 0.42, y: 0.41, z: -0.02 }; // left eye
  face[263] = { x: 0.58, y: 0.41, z: -0.02 }; // right eye
  face[1] = { x: 0.5, y: 0.48, z: -0.06 }; // nose tip

  if (overrides) {
    for (const [idxStr, lm] of Object.entries(overrides)) {
      if (lm) face[Number(idxStr)] = lm;
    }
  }
  return face;
}

function makeHandLandmarks(mirrored = false, scale = 1): NormalizedLandmark[] {
  const hand: NormalizedLandmark[] = Array.from({ length: 21 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));
  const sx = mirrored ? -1 : 1;
  const pt = (dx: number, dy: number): NormalizedLandmark => ({
    x: 0.5 + dx * sx * scale,
    y: 0.72 + dy * scale,
    z: 0,
  });

  hand[0] = pt(0, 0.14); // wrist
  hand[5] = pt(0.08, -0.14); // index MCP
  hand[6] = pt(0.09, -0.25); // index PIP
  hand[9] = pt(0.01, -0.17); // middle MCP
  hand[10] = pt(0.01, -0.29); // middle PIP
  hand[13] = pt(-0.06, -0.15); // ring MCP
  hand[14] = pt(-0.07, -0.27); // ring PIP
  hand[17] = pt(-0.12, -0.10); // pinky MCP
  hand[18] = pt(-0.14, -0.20); // pinky PIP
  return hand;
}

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

describe("Catalog Filtering & VTO Asset Integrity", () => {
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
    assert.ok(vtoOnly.length >= 7);
    assert.equal(
      vtoOnly.every((p) => p.isVtoEnabled && Boolean(p.vtoConfig?.assetUrl)),
      true
    );
  });

  it("verifies every VTO product asset exists in public/images", () => {
    const vtoProducts = SAMPLE_PRODUCTS.filter((p) => p.isVtoEnabled);
    for (const product of vtoProducts) {
      assert.ok(product.vtoConfig, `Missing vtoConfig metadata on ${product.slug}`);
      const assetPath = path.join(
        process.cwd(),
        "public",
        product.vtoConfig.assetUrl.replace(/^\//, "")
      );
      assert.ok(
        fs.existsSync(assetPath),
        `Expected VTO asset file to exist: ${assetPath}`
      );
    }
  });
});

describe("Virtual Try-On Solvers — Earrings, Necklaces, Rings, Bracelets & Presets", () => {
  const dropEarringConfig: VtoAssetConfig = {
    jewelryType: "earring",
    earringStyle: "drop",
    primaryAssetUrl: "/images/vto-earrings-drop.png",
    anchorX: 0.5,
    anchorY: 0.08,
    defaultScale: 1,
    physicalWidthMm: 14,
    rotationOffsetDeg: 0,
    offsetXNorm: 0,
    offsetYNorm: 0,
    bilateralMode: "pair_mirrored",
  };

  const studEarringConfig: VtoAssetConfig = {
    ...dropEarringConfig,
    earringStyle: "stud",
    physicalWidthMm: 9,
  };

  it("places bilateral earrings symmetrically when both ears are visible and hides/fades far ear on strong head turn", () => {
    const frontFace = makeFaceLandmarks();
    const front = solveEarringPlacements(
      frontFace,
      dropEarringConfig,
      DEFAULT_VTO_ADJUSTMENT,
      16 / 9
    );
    assert.equal(front.length, 2);
    assert.ok(front[0]!.x < front[1]!.x);
    assert.equal(front[0]!.flipX, false);
    assert.equal(front[1]!.flipX, true);
    assert.ok(front[0]!.opacity > 0.9 && front[1]!.opacity > 0.9);

    // Turn head sharply toward the left (nose shifts left, right ear moves back in z)
    const turnedFace = makeFaceLandmarks({
      1: { x: 0.37, y: 0.48, z: -0.06 },
      234: { x: 0.33, y: 0.44, z: 0.14 },
      454: { x: 0.65, y: 0.44, z: -0.06 },
    });
    const turned = solveEarringPlacements(
      turnedFace,
      dropEarringConfig,
      DEFAULT_VTO_ADJUSTMENT,
      16 / 9
    );
    assert.ok(turned.length >= 1);
    const leftAfter = turned.find((p) => p.id === "earring-left");
    const rightAfter = turned.find((p) => p.id === "earring-right");
    assert.ok(rightAfter, "Near ear should remain visible");
    if (leftAfter) {
      assert.ok(
        leftAfter.opacity < rightAfter.opacity,
        "Far ear should fade relative to near ear on yaw"
      );
      assert.ok(
        (leftAfter.scaleX ?? 1) < (rightAfter.scaleX ?? 1),
        "Far ear should horizontally foreshorten"
      );
    }
  });

  it("damps drop earring rotation more than stud earring rotation when head tilts", () => {
    const tiltedFace = makeFaceLandmarks({
      33: { x: 0.42, y: 0.38, z: -0.02 },
      263: { x: 0.58, y: 0.44, z: -0.02 },
    });
    const drops = solveEarringPlacements(
      tiltedFace,
      dropEarringConfig,
      DEFAULT_VTO_ADJUSTMENT,
      1
    );
    const studs = solveEarringPlacements(
      tiltedFace,
      studEarringConfig,
      DEFAULT_VTO_ADJUSTMENT,
      1
    );
    assert.equal(drops.length, 2);
    assert.equal(studs.length, 2);
    assert.ok(
      Math.abs(drops[0]!.rotationRad) < Math.abs(studs[0]!.rotationRad),
      "Gravity-damped drop earring should tilt less than rigid stud"
    );
  });

  it("calibrates earrings true-to-size in real millimeters using physicalHeightMm and IPD + face width", () => {
    const face = makeFaceLandmarks({
      133: { x: 0.46, y: 0.41, z: -0.02 }, // left eye inner
      362: { x: 0.54, y: 0.41, z: -0.02 }, // right eye inner
      468: { x: 0.425, y: 0.41, z: -0.02 }, // left iris (~0.15 IPD -> 63mm; faceWidth 0.32 -> 135mm)
      473: { x: 0.575, y: 0.41, z: -0.02 }, // right iris
    });

    const hoop15mm: VtoAssetConfig = {
      jewelryType: "earring",
      earringStyle: "hoop",
      primaryAssetUrl: "/images/vto-earrings-hoops.png",
      anchorX: 0.6,
      anchorY: 0.24,
      referenceWidthPx: 281,
      referenceHeightPx: 627,
      defaultScale: 1,
      physicalWidthMm: 6.7,
      physicalHeightMm: 15,
      rotationOffsetDeg: 0,
      offsetXNorm: 0,
      offsetYNorm: 0,
      bilateralMode: "pair_mirrored",
    };

    const drop28mm: VtoAssetConfig = {
      jewelryType: "earring",
      earringStyle: "drop",
      primaryAssetUrl: "/images/vto-earrings-drop.png",
      anchorX: 0.5,
      anchorY: 0.082,
      referenceWidthPx: 191,
      referenceHeightPx: 627,
      defaultScale: 1,
      physicalWidthMm: 8.5,
      physicalHeightMm: 28,
      rotationOffsetDeg: 0,
      offsetXNorm: 0,
      offsetYNorm: 0,
      bilateralMode: "pair_mirrored",
    };

    const hoopPlacements = solveEarringPlacements(
      face,
      hoop15mm,
      DEFAULT_VTO_ADJUSTMENT,
      1
    );
    const dropPlacements = solveEarringPlacements(
      face,
      drop28mm,
      DEFAULT_VTO_ADJUSTMENT,
      1
    );

    // Rendered height in normalized frame units: widthNorm * (refH / refW)
    const hoopHeightNorm = hoopPlacements[0]!.widthNorm * (627 / 281);
    const dropHeightNorm = dropPlacements[0]!.widthNorm * (627 / 191);
    const pxPerMm = 0.32 / 135; // faceWidth 0.32 = 135mm
    const hoopRenderedMm = hoopHeightNorm / pxPerMm;
    const dropRenderedMm = dropHeightNorm / pxPerMm;

    assert.ok(
      hoopRenderedMm >= 14.0 && hoopRenderedMm <= 16.0,
      `Expected 15 mm huggie hoop within ±1 mm, got ${hoopRenderedMm.toFixed(2)} mm`
    );
    assert.ok(
      dropRenderedMm >= 26.5 && dropRenderedMm <= 29.5,
      `Expected 28 mm drop earring within ±1.5 mm, got ${dropRenderedMm.toFixed(2)} mm`
    );
  });

  it("anchors necklaces below chin with Pose+Face combined, supports tilted shoulders, drop ratios, and Face-only fallback", () => {
    const pose: NormalizedLandmark[] = Array.from({ length: 33 }, () => ({
      x: 0.5,
      y: 0.5,
      z: 0,
    }));
    pose[11] = { x: 0.28, y: 0.76, z: 0 };
    pose[12] = { x: 0.72, y: 0.76, z: 0 };
    const face = makeFaceLandmarks();

    const chokerConfig: VtoAssetConfig = {
      jewelryType: "necklace",
      primaryAssetUrl: "/images/vto-necklace-pearl.png",
      anchorX: 0.5,
      anchorY: 0.14,
      defaultScale: 1,
      physicalWidthMm: 145,
      necklaceDropRatio: 0.48,
      rotationOffsetDeg: 0,
      offsetXNorm: 0,
      offsetYNorm: 0,
    };
    const matineeConfig: VtoAssetConfig = {
      ...chokerConfig,
      necklaceDropRatio: 0.85,
    };

    const choker = solveNecklacePlacement(
      { poseLandmarks: pose, faceLandmarks: face },
      chokerConfig,
      DEFAULT_VTO_ADJUSTMENT,
      16 / 9
    );
    const matinee = solveNecklacePlacement(
      { poseLandmarks: pose, faceLandmarks: face },
      matineeConfig,
      DEFAULT_VTO_ADJUSTMENT,
      16 / 9
    );
    assert.equal(choker.length, 1);
    assert.equal(matinee.length, 1);
    assert.ok(Math.abs(choker[0]!.x - 0.5) < 0.02);
    assert.ok(choker[0]!.y > face[152]!.y, "Necklace must seat below the chin");
    assert.ok(
      (matinee[0]!.scaleY ?? 1) > (choker[0]!.scaleY ?? 1),
      "Longer drop ratio should stretch chain drape taller than choker"
    );

    // Close-up Face-only fallback when shoulders leave frame
    const faceOnly = solveNecklacePlacement(
      { faceLandmarks: face },
      chokerConfig,
      DEFAULT_VTO_ADJUSTMENT,
      3 / 4
    );
    assert.equal(faceOnly.length, 1);
    assert.ok(faceOnly[0]!.y > face[152]!.y);
  });

  it("tracks rings across left/right hands, all 4 fingers, proximity scale, and rotated hands", () => {
    const rightHand = makeHandLandmarks(false, 1);
    const leftHand = makeHandLandmarks(true, 1);
    const closeHand = makeHandLandmarks(false, 1.4);

    const ringConfig: VtoAssetConfig = {
      jewelryType: "ring",
      primaryAssetUrl: "/images/vto-ring-solitaire.png",
      anchorX: 0.5,
      anchorY: 0.5,
      defaultScale: 1,
      physicalWidthMm: 18,
      rotationOffsetDeg: 0,
      offsetXNorm: 0,
      offsetYNorm: 0,
      wrapShading: true,
    };

    const fingers: RingFinger[] = ["index", "middle", "ring", "pinky"];
    const fingerPositions = fingers.map((selectedFinger) => {
      const res = solveRingPlacement(
        rightHand,
        ringConfig,
        { ...DEFAULT_VTO_ADJUSTMENT, selectedFinger },
        16 / 9
      );
      assert.equal(res.length, 1);
      assert.equal(res[0]!.wrapShading, true);
      return res[0]!;
    });

    // Distinct finger X coordinates across index -> pinky
    assert.ok(fingerPositions[0]!.x > fingerPositions[1]!.x);
    assert.ok(fingerPositions[1]!.x > fingerPositions[2]!.x);
    assert.ok(fingerPositions[2]!.x > fingerPositions[3]!.x);

    // Ring must seat on proximal phalanx (above MCP y, below PIP y), never in palm
    const ringRes = fingerPositions[2]!;
    assert.ok(ringRes.y < rightHand[13]!.y && ringRes.y > rightHand[14]!.y);

    // Left hand mirrors X cleanly
    const leftRing = solveRingPlacement(
      leftHand,
      ringConfig,
      { ...DEFAULT_VTO_ADJUSTMENT, selectedFinger: "ring" },
      16 / 9
    );
    assert.equal(leftRing.length, 1);
    assert.ok(leftRing[0]!.x > 0.5);

    // Closer hand yields proportionally larger ring width
    const closeRing = solveRingPlacement(
      closeHand,
      ringConfig,
      { ...DEFAULT_VTO_ADJUSTMENT, selectedFinger: "ring" },
      16 / 9
    );
    assert.ok(closeRing[0]!.widthNorm > ringRes.widthNorm * 1.25);
  });

  it("seats bracelets cleanly behind the wrist crease onto the forearm with optional elbow refinement", () => {
    const hand = makeHandLandmarks(false, 1);
    const closeHand = makeHandLandmarks(false, 1.35);

    const braceletConfig: VtoAssetConfig = {
      jewelryType: "bracelet",
      primaryAssetUrl: "/images/vto-bracelet-cuff.png",
      anchorX: 0.5,
      anchorY: 0.5,
      defaultScale: 1,
      physicalWidthMm: 62,
      rotationOffsetDeg: 0,
      offsetXNorm: 0,
      offsetYNorm: 0,
      wrapShading: true,
    };

    const br = solveBraceletPlacement(
      hand,
      braceletConfig,
      DEFAULT_VTO_ADJUSTMENT,
      16 / 9
    );
    assert.equal(br.length, 1);
    assert.equal(br[0]!.wrapShading, true);
    // Seated behind wrist crease (greater Y than wrist landmark when hand points up)
    assert.ok(br[0]!.y > hand[0]!.y);

    const brClose = solveBraceletPlacement(
      closeHand,
      braceletConfig,
      DEFAULT_VTO_ADJUSTMENT,
      16 / 9
    );
    assert.ok(brClose[0]!.widthNorm > br[0]!.widthNorm * 1.2);
  });

  it("solves calibrated studio preset models for all 4 categories and stabilizes via One Euro & TransformSmoother", () => {
    for (const category of ["earring", "necklace", "ring", "bracelet"] as const) {
      const model = SAMPLE_VTO_PRESET_MODELS.find(
        (m) => m.jewelryType === category
      );
      const product = SAMPLE_PRODUCTS.find(
        (p) => p.isVtoEnabled && p.vtoConfig?.jewelryType === category
      );
      assert.ok(model, `Missing preset model for ${category}`);
      assert.ok(product?.vtoConfig, `Missing sample VTO product for ${category}`);

      const vtoAsset: VtoAssetConfig = {
        jewelryType: product.vtoConfig.jewelryType,
        primaryAssetUrl: product.vtoConfig.assetUrl,
        secondaryAssetUrl: product.vtoConfig.secondaryAssetUrl ?? null,
        anchorX: product.vtoConfig.anchorX,
        anchorY: product.vtoConfig.anchorY,
        referenceWidthPx: product.vtoConfig.referenceWidthPx,
        referenceHeightPx: product.vtoConfig.referenceHeightPx,
        defaultScale: product.vtoConfig.defaultScale,
        physicalWidthMm: product.vtoConfig.physicalWidthMm,
        rotationOffsetDeg: product.vtoConfig.rotationOffsetDeg,
        offsetXNorm: product.vtoConfig.offsetXNorm,
        offsetYNorm: product.vtoConfig.offsetYNorm,
        bilateralMode: product.vtoConfig.bilateralMode,
        earringStyle: product.vtoConfig.earringStyle,
        necklaceDropRatio: product.vtoConfig.necklaceDropRatio,
        defaultFinger: product.vtoConfig.defaultFinger,
        wrapShading: product.vtoConfig.wrapShading,
      };

      const placements = solvePresetModelPlacements(
        model.anchors,
        vtoAsset,
        DEFAULT_VTO_ADJUSTMENT
      );
      assert.ok(
        placements.length >= (category === "earring" ? 2 : 1),
        `Expected calibrated preset placement(s) for ${category}`
      );
      for (const pl of placements) {
        assert.ok(pl.x > 0.05 && pl.x < 0.95);
        assert.ok(pl.y > 0.05 && pl.y < 0.95);
        assert.ok(pl.widthNorm > 0.02 && pl.widthNorm < 0.9);
      }
    }

    const fallback = buildManualFallbackPlacement(
      dropEarringConfig,
      DEFAULT_VTO_ADJUSTMENT
    );
    assert.equal(fallback.x, 0.5);
    assert.equal(fallback.y, 0.5);

    const filter = new OneEuroFilter();
    const s1 = filter.filter(0.5, 0);
    const s2 = filter.filter(0.52, 16);
    assert.equal(s1, 0.5);
    assert.ok(s2 > 0.5 && s2 < 0.52);

    const smoother = new TransformSmoother();
    const t0 = smoother.smooth({ ...fallback, archFactor: 0.1 }, 0);
    const t1 = smoother.smooth({ ...fallback, x: 0.54, archFactor: 0.18 }, 16);
    assert.equal(t0.x, 0.5);
    assert.ok(t1.x > 0.5 && t1.x < 0.54);
    assert.ok(
      t1.archFactor !== undefined &&
        t1.archFactor > 0.1 &&
        t1.archFactor < 0.18
    );
  });
});

describe("Photorealistic VTO Compositing — Cylindrical Mesh, Scene Lighting & Skin Occlusion", () => {
  it("projects C0/C1-continuous cylindrical mesh slices with foreshortening and rigid center-stone preservation", () => {
    const cuffSlices = computeCylindricalSlices({
      widthPx: 200,
      archFactor: 0.115,
      wrapStrength: 0.88,
      centerRigidSpan: 0,
      sliceCount: 36,
    });
    assert.equal(cuffSlices.length, 36);

    // Adjacent strips must meet continuously with zero staircase jumps
    for (let i = 0; i < cuffSlices.length - 1; i++) {
      const curr = cuffSlices[i]!;
      const next = cuffSlices[i + 1]!;
      assert.ok(Math.abs(curr.dstX + curr.dstW - next.dstX) < 0.05);
      assert.ok(Math.abs(curr.dstY1 - next.dstY0) < 0.05);
    }

    // Perspective foreshortening: outer wrap edge strips are narrower than center strips
    const centerW = cuffSlices[18]!.dstW;
    const edgeW = cuffSlices[0]!.dstW;
    assert.ok(
      edgeW < centerW * 0.82,
      "Outer curved slices must foreshorten relative to center"
    );

    // Rigid center stone preservation for solitaire rings
    const ringSlices = computeCylindricalSlices({
      widthPx: 140,
      archFactor: 0.09,
      wrapStrength: 0.84,
      centerRigidSpan: 0.3,
      sliceCount: 32,
    });
    const centerRingSlice = ringSlices[16]!;
    const outerRingSlice = ringSlices[1]!;
    assert.ok(
      Math.abs(centerRingSlice.shearY) < 0.001,
      "Center solitaire stone must remain flat and undistorted"
    );
    assert.ok(
      Math.abs(outerRingSlice.shearY) > 0.05,
      "Outer gold shank must curve smoothly around the finger"
    );
  });

  it("estimates ambient exposure, local skin RGB, and directional key-light vector from pixel buffers", () => {
    const w = 80;
    const h = 80;
    const makeDirectionalFrame = (
      baseLum: number,
      lightFromLeft: boolean
    ): Uint8ClampedArray => {
      const buf = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const nx = x / (w - 1);
          const dirBoost = lightFromLeft ? (1 - nx) * 75 : nx * 75;
          const idx = (y * w + x) * 4;
          buf[idx] = Math.min(255, Math.round(baseLum + dirBoost));
          buf[idx + 1] = Math.min(255, Math.round(baseLum * 0.82 + dirBoost * 0.85));
          buf[idx + 2] = Math.min(255, Math.round(baseLum * 0.68 + dirBoost * 0.72));
          buf[idx + 3] = 255;
        }
      }
      return buf;
    };

    const dimLeftLit = analyzeSceneLightingFromPixels({
      data: makeDirectionalFrame(70, true),
      width: w,
      height: h,
      focusXNorm: 0.5,
      focusYNorm: 0.5,
    });
    const brightRightLit = analyzeSceneLightingFromPixels({
      data: makeDirectionalFrame(175, false),
      width: w,
      height: h,
      focusXNorm: 0.5,
      focusYNorm: 0.5,
    });

    assert.ok(
      brightRightLit.exposureMultiplier > dimLeftLit.exposureMultiplier + 0.12,
      "Bright scene must produce higher exposure multiplier than dim scene"
    );
    assert.ok(
      dimLeftLit.keyLightX < 0 && brightRightLit.keyLightX > 0,
      "Key-light horizontal vector must track the lit side of skin"
    );
    assert.ok(brightRightLit.skinRgb.r > brightRightLit.skinRgb.b);

    const blended = lerpSceneLighting(dimLeftLit, brightRightLit, 0.5);
    assert.ok(
      blended.exposureMultiplier > dimLeftLit.exposureMultiplier &&
        blended.exposureMultiplier < brightRightLit.exposureMultiplier
    );
  });

  it("detects wrist skin-to-background silhouette edges for shadow clipping occlusion", () => {
    const w = 100;
    const h = 100;
    const buf = new Uint8ClampedArray(w * h * 4);
    // Cool ivory background everywhere; warm skin cylinder spanning x in [32..68]
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const isSkin = x >= 32 && x <= 68;
        buf[idx] = isSkin ? 205 : 236;
        buf[idx + 1] = isSkin ? 158 : 236;
        buf[idx + 2] = isSkin ? 128 : 238;
        buf[idx + 3] = 255;
      }
    }

    const occ = analyzeSkinOcclusionFromPixels({
      data: buf,
      width: w,
      height: h,
      placement: {
        id: "bracelet-test",
        jewelryType: "bracelet",
        x: 0.5,
        y: 0.5,
        widthNorm: 0.44, // spans x in [28..72], slightly wider than skin [32..68]
        rotationRad: 0,
        opacity: 1,
        assetUrl: "/images/vto-bracelet-cuff.png",
        anchorX: 0.5,
        anchorY: 0.5,
      },
      mirrorBackground: false,
    });

    assert.equal(occ.hasSkinBounds, true);
    assert.ok(
      occ.leftEdgeNorm > -0.49 && occ.leftEdgeNorm <= -0.34,
      `Expected tight left skin clip bound, got ${occ.leftEdgeNorm}`
    );
    assert.ok(
      occ.rightEdgeNorm < 0.49 && occ.rightEdgeNorm >= 0.34,
      `Expected tight right skin clip bound, got ${occ.rightEdgeNorm}`
    );
  });
});
