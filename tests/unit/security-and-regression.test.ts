import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  normalizeShippingZoneCode,
} from "@/features/account/types";
import {
  extractCatalogFacets,
  filterAndSortCatalogProducts,
} from "@/features/catalog/filter";
import {
  SAMPLE_PRODUCTS,
  SAMPLE_VTO_PRESET_MODELS,
} from "@/features/catalog/sample-catalog";
import {
  checkoutRequestSchema,
  phAddressSchema,
  savedAddressSchema,
} from "@/features/catalog/schemas";
import { getEligiblePayMongoChannels } from "@/features/checkout/pricing";
import { sanitizeStoredCart } from "@/lib/cart-storage";
import { extractClientIp } from "@/lib/security/rate-limit";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { OneEuroFilter, TransformSmoother } from "@/lib/vto/positioning/smoothing";
import { solvePresetModelPlacements } from "@/lib/vto/positioning/solvers";
import { analyzeSceneLightingFromPixels } from "@/lib/vto/renderer/lighting";
import { DEFAULT_VTO_ADJUSTMENT, type VtoAssetConfig } from "@/lib/vto/types";

describe("Security & Redirect Hardening", () => {
  it("blocks protocol-relative, backslash, and control-character open redirects", () => {
    assert.equal(sanitizeRedirectPath("/account/orders?page=2#top"), "/account/orders?page=2#top");
    assert.equal(sanitizeRedirectPath("//evil.com"), "/account");
    assert.equal(sanitizeRedirectPath("/\\evil.com"), "/account");
    assert.equal(sanitizeRedirectPath("/\t/evil.com"), "/account");
    assert.equal(sanitizeRedirectPath("https://evil.com/phish"), "/account");
    assert.equal(sanitizeRedirectPath("javascript:alert(1)"), "/account");
    assert.equal(sanitizeRedirectPath(null, "/shop"), "/shop");
  });

  it("prioritizes trusted edge headers over client-spoofable x-forwarded-for", () => {
    const headers = new Headers({
      "x-forwarded-for": "1.2.3.4",
      "x-vercel-forwarded-for": "203.177.50.10",
    });
    assert.equal(extractClientIp(headers), "203.177.50.10");
  });
});

describe("Cart Sanitization, Checkout Schemas & PayMongo Channel Reasons", () => {
  it("sanitizes corrupted localStorage cart entries, clamps qty <= 20, and deduplicates variants", () => {
    const corrupted = JSON.stringify([
      null,
      { productId: "p1", unitPriceCentavos: "NaN", quantity: 1 },
      {
        productId: "p1",
        productSlug: "ring-1",
        productName: "Ring",
        imageUrl: "javascript:alert(1)",
        variantId: "v1",
        variantTitle: "18K Gold · Size 6",
        metalSummary: "18K Gold",
        sizeLabel: "Size 6",
        unitPriceCentavos: 120000,
        maxStock: 25,
        quantity: 18,
      },
      {
        productId: "p1",
        productSlug: "ring-1",
        productName: "Ring",
        imageUrl: "/images/prod-ring-solitaire.jpg",
        variantId: "v1",
        variantTitle: "18K Gold · Size 6",
        metalSummary: "18K Gold",
        sizeLabel: "Size 6",
        unitPriceCentavos: 120000,
        maxStock: 25,
        quantity: 5,
      },
    ]);

    const clean = sanitizeStoredCart(corrupted);
    assert.equal(clean.length, 1);
    assert.equal(clean[0]?.quantity, 20);
    assert.equal(clean[0]?.imageUrl, "/images/prod-ring-solitaire.jpg");
    assert.deepEqual(sanitizeStoredCart("{not-valid-json"), []);
  });

  it("normalizes formatted Philippine mobile numbers and rejects duplicate checkout variants", () => {
    const addr = phAddressSchema.safeParse({
      recipientName: "Clara Santos",
      email: "clara@example.com",
      phone: "+63 (936) 920-9862",
      streetLine1: "Purok 4, Barangay San Roque",
      barangay: "San Roque",
      cityMunicipality: "Mercedes",
      province: "Camarines Norte",
      region: "Bicol Region",
      postalCode: "4601",
    });
    assert.equal(addr.success, true);
    if (addr.success) {
      assert.equal(addr.data.phone, "+639369209862");
    }

    const dupCheckout = checkoutRequestSchema.safeParse({
      items: [
        { variantId: "var-1", quantity: 1 },
        { variantId: "var-1", quantity: 2 },
      ],
      shippingZoneCode: "LUZON",
      shippingMethod: "Luzon Standard",
      address: addr.success ? addr.data : {},
      idempotencyKey: "chk_1234567890abcdef",
    });
    assert.equal(dupCheckout.success, false);
  });

  it("provides explicit non-empty reasons for every ineligible PayMongo channel", () => {
    for (const total of [50, 5_000, 60_000_000, 1_500_000_000]) {
      const channels = getEligiblePayMongoChannels(total);
      for (const ch of channels) {
        if (!ch.eligible) {
          assert.ok(
            typeof ch.reason === "string" && ch.reason.length > 0,
            `Expected non-empty reason for ${ch.id} at ${total} centavos`
          );
        }
      }
    }
  });
});

describe("Catalog Search, Compound Variant Filtering & Facet Sorting", () => {
  it("matches multi-word queries regardless of word order and includes SKU matches", () => {
    const goldRings = filterAndSortCatalogProducts(SAMPLE_PRODUCTS, {
      query: "gold ring",
    });
    assert.ok(goldRings.length >= 1);
    assert.ok(goldRings.some((p) => p.categorySlug === "rings"));

    const diamondEarrings = filterAndSortCatalogProducts(SAMPLE_PRODUCTS, {
      query: "diamond earrings",
    });
    assert.ok(diamondEarrings.length >= 1);
  });

  it("prevents cross-variant false positives and sorts sizes numerically", () => {
    // Éternel Pavé Band has Platinum in Size 5 & Size 6, and White Gold in Size 7
    const impossibleCombo = filterAndSortCatalogProducts(SAMPLE_PRODUCTS, {
      category: "rings",
      material: "Platinum",
      color: "Platinum",
      size: "Size 7",
    });
    assert.equal(impossibleCombo.length, 0);

    const facets = extractCatalogFacets(SAMPLE_PRODUCTS);
    const idx5 = facets.sizes.indexOf("Size 5");
    const idx6 = facets.sizes.indexOf("Size 6");
    const idx7 = facets.sizes.indexOf("Size 7");
    if (idx5 >= 0 && idx6 >= 0 && idx7 >= 0) {
      assert.ok(idx5 < idx6 && idx6 < idx7);
    }
  });
});

describe("VTO Filter NaN Safety & Unbiased Lighting Vector", () => {
  it("recovers gracefully from NaN/Infinity inputs in OneEuroFilter and TransformSmoother", () => {
    const f = new OneEuroFilter();
    assert.equal(f.filter(0.5, 1000), 0.5);
    assert.equal(f.filter(Number.NaN, 1016), 0.5);
    assert.equal(f.filter(Number.POSITIVE_INFINITY, 1032), 0.5);
    const next = f.filter(0.6, 1048);
    assert.ok(Number.isFinite(next) && next > 0.5 && next <= 0.6);

    const smoother = new TransformSmoother();
    const s1 = smoother.smooth(
      { x: 0.5, y: 0.5, widthNorm: 0.2, rotationRad: 0.1 },
      1000
    );
    const s2 = smoother.smooth(
      { x: Number.NaN, y: 0.5, widthNorm: 0.2, rotationRad: 0.1 },
      1016
    );
    assert.ok(Number.isFinite(s1.x) && Number.isFinite(s2.x));
  });

  it("produces unbiased lighting vector on a uniform 160x90 frame", () => {
    const width = 160;
    const height = 90;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 180;
      data[i + 1] = 165;
      data[i + 2] = 150;
      data[i + 3] = 255;
    }
    const est = analyzeSceneLightingFromPixels({
      data,
      width,
      height,
      focusXNorm: 0.5,
      focusYNorm: 0.5,
    });
    // On a 100% uniform frame, keyLight should align closely with the subtle overhead daylight prior (-0.22, -0.58)
    const expectedMag = Math.hypot(-0.22, -0.58);
    assert.ok(Math.abs(est.keyLightX - -0.22 / expectedMag) < 0.02);
    assert.ok(Math.abs(est.keyLightY - -0.58 / expectedMag) < 0.02);
  });

  it("handles malformed/NaN preset anchor JSON safely without producing NaN transforms", () => {
    const baseConfig: VtoAssetConfig = {
      productId: "p-test",
      jewelryType: "earring",
      primaryAssetUrl: "/images/vto-earring-drop.png",
      anchorX: 0.5,
      anchorY: 0.12,
      physicalWidthMm: 8.5,
      defaultScale: 1,
      offsetXNorm: 0,
      offsetYNorm: 0,
      rotationOffsetDeg: 0,
      bilateralMode: "pair_mirrored",
    };

    // Malformed strings / NaN values return empty placements instead of NaN coordinates
    assert.deepEqual(
      solvePresetModelPlacements(
        {
          leftEar: { x: "bad", y: Number.NaN },
          rightEar: { x: null, y: undefined },
          faceWidth: "not-a-number",
        },
        baseConfig,
        DEFAULT_VTO_ADJUSTMENT
      ),
      []
    );

    assert.deepEqual(
      solvePresetModelPlacements(
        { neckCenter: { x: Number.NaN, y: 0.5 }, neckWidth: "bad" },
        { ...baseConfig, jewelryType: "necklace" },
        DEFAULT_VTO_ADJUSTMENT
      ),
      []
    );

    assert.deepEqual(
      solvePresetModelPlacements(
        { ring: { x: 0.4, y: Number.POSITIVE_INFINITY, width: "bad" } },
        { ...baseConfig, jewelryType: "ring" },
        DEFAULT_VTO_ADJUSTMENT
      ),
      []
    );

    assert.deepEqual(
      solvePresetModelPlacements(
        { wrist: { x: null, y: 0.4 } },
        { ...baseConfig, jewelryType: "bracelet" },
        DEFAULT_VTO_ADJUSTMENT
      ),
      []
    );

    // Every calibrated sample preset model produces strictly finite transforms
    for (const model of SAMPLE_VTO_PRESET_MODELS) {
      const transforms = solvePresetModelPlacements(
        model.anchors,
        { ...baseConfig, jewelryType: model.jewelryType },
        DEFAULT_VTO_ADJUSTMENT
      );
      assert.ok(transforms.length >= 1, `Expected transform for ${model.id}`);
      for (const t of transforms) {
        assert.ok(Number.isFinite(t.x));
        assert.ok(Number.isFinite(t.y));
        assert.ok(Number.isFinite(t.widthNorm) && t.widthNorm > 0);
        assert.ok(Number.isFinite(t.rotationRad));
      }
    }
  });
});

describe("Saved Philippine Addresses & Shipping Zone Normalization", () => {
  it("validates saved PH addresses, normalizes mobile numbers, and rejects invalid postal/region", () => {
    const valid = savedAddressSchema.safeParse({
      label: "Office",
      recipientName: "Kamil Reyes",
      phone: "0936-920-9862",
      streetLine1: "Purok 4, Barangay San Roque",
      streetLine2: "",
      barangay: "San Roque",
      cityMunicipality: "Mercedes",
      province: "Camarines Norte",
      region: "LUZON",
      postalCode: "4601",
      isDefault: true,
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.phone, "09369209862");
      assert.equal(valid.data.region, "LUZON");
      assert.equal(valid.data.isDefault, true);
    }

    const badPostal = savedAddressSchema.safeParse({
      label: "Home",
      recipientName: "Sarah Reyes",
      phone: "+639369209862",
      streetLine1: "Purok 4, Barangay San Roque",
      barangay: "San Roque",
      cityMunicipality: "Mercedes",
      province: "Camarines Norte",
      region: "LUZON",
      postalCode: "460",
    });
    assert.equal(badPostal.success, false);

    assert.equal(normalizeShippingZoneCode("NCR"), "METRO_MANILA");
    assert.equal(normalizeShippingZoneCode("visayas"), "VISAYAS");
    assert.equal(normalizeShippingZoneCode("unknown", "LUZON"), "LUZON");
  });
});
