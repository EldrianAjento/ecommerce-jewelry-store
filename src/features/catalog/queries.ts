import "server-only";
import { cache } from "react";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  SAMPLE_CATEGORIES,
  SAMPLE_COLLECTIONS,
  SAMPLE_PRODUCTS,
  SAMPLE_REVIEWS,
  SAMPLE_SHIPPING_ZONES,
  SAMPLE_VTO_PRESET_MODELS,
} from "@/features/catalog/sample-catalog";
import type {
  CatalogCategory,
  CatalogCollection,
  CatalogFilterParams,
  CatalogProduct,
  CatalogReview,
  ShippingZone,
  VtoPresetModel,
} from "@/types/catalog";
import { filterAndSortCatalogProducts } from "@/features/catalog/filter";

const loadAllCatalogProducts = cache(
  async (): Promise<{
    products: CatalogProduct[];
    dataSource: "supabase" | "dev-sample";
  }> => {
    let products: CatalogProduct[] = [];
    let dataSource: "supabase" | "dev-sample" = "dev-sample";

    if (isSupabaseClientEnvConfigured()) {
      try {
        const supabase = await createServerSupabaseClient();
        const { data, error } = await supabase
          .from("products")
          .select(
            `
          id, name, slug, sku_prefix, short_description, description, jewelry_type,
          base_price_centavos, compare_at_price_centavos, material_summary, gemstone_summary,
          weight_grams, care_instructions, is_bestseller, is_new_arrival, is_featured,
          is_vto_enabled, rating_avg, review_count, popularity_score, status, created_at,
          categories!inner ( slug, name ),
          product_variants (
            id, product_id, sku, title, metal_type, metal_purity, color, size_label,
            length_cm, stone_spec, price_centavos, compare_at_price_centavos,
            stock_quantity, reserved_quantity, low_stock_threshold, is_default, is_active
          ),
          product_images ( id, variant_id, storage_path, alt_text, display_order, is_primary ),
          product_collections ( collections ( slug ) ),
          vto_configs (
            id, jewelry_type, asset_storage_path, secondary_asset_storage_path,
            anchor_x, anchor_y, default_scale, physical_width_mm, rotation_offset_deg,
            offset_x_norm, offset_y_norm, bilateral_mode, necklace_drop_ratio,
            default_finger, is_verified, render_metadata_json
          )
        `
          )
          .eq("status", "active");

        if (!error && Array.isArray(data) && data.length > 0) {
          const mapped = mapSupabaseProductRows(
            data as unknown as Record<string, unknown>[]
          );
          if (mapped.length > 0) {
            products = mapped;
            dataSource = "supabase";
          }
        }
      } catch {
        // Fallback to dev sample catalog only outside production when DB isn't migrated yet
      }
    }

    if (products.length === 0 && process.env.NODE_ENV !== "production") {
      products = SAMPLE_PRODUCTS;
      dataSource = "dev-sample";
    }

    return { products, dataSource };
  }
);

/**
 * Queries live Supabase PostgreSQL when configured and populated; memoized per
 * request via `React.cache()` to eliminate duplicate catalog fetches.
 */
export async function getCatalogProducts(
  filters?: CatalogFilterParams
): Promise<{ products: CatalogProduct[]; dataSource: "supabase" | "dev-sample" }> {
  const { products, dataSource } = await loadAllCatalogProducts();
  return {
    products: filters ? filterAndSortCatalogProducts(products, filters) : products,
    dataSource,
  };
}

export async function getProductBySlug(
  slug: string
): Promise<CatalogProduct | null> {
  const { products } = await getCatalogProducts();
  return products.find((p) => p.slug === slug) ?? null;
}

export async function getCategories(): Promise<CatalogCategory[]> {
  if (isSupabaseClientEnvConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("categories")
        .select("id, name, slug, description, image_storage_path, display_order")
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        return (data as unknown as Array<Record<string, unknown>>).map((row) => ({
          id: String(row.id),
          name: String(row.name),
          slug: String(row.slug),
          description: String(row.description ?? ""),
          imageUrl: String(row.image_storage_path ?? "/images/prod-ring-solitaire.jpg"),
          displayOrder: Number(row.display_order ?? 0),
        }));
      }
    } catch {
      // fallback below in dev
    }
  }

  return process.env.NODE_ENV !== "production" ? SAMPLE_CATEGORIES : [];
}

export async function getCollections(): Promise<CatalogCollection[]> {
  if (isSupabaseClientEnvConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("collections")
        .select("id, name, slug, description, is_featured, display_order")
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        return (data as unknown as Array<Record<string, unknown>>).map((row) => ({
          id: String(row.id),
          name: String(row.name),
          slug: String(row.slug),
          description: String(row.description ?? ""),
          isFeatured: Boolean(row.is_featured),
          displayOrder: Number(row.display_order ?? 0),
        }));
      }
    } catch {
      // fallback below in dev
    }
  }

  return process.env.NODE_ENV !== "production" ? SAMPLE_COLLECTIONS : [];
}

export async function getShippingZones(): Promise<ShippingZone[]> {
  if (isSupabaseClientEnvConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("shipping_zones")
        .select("*")
        .eq("is_active", true);

      if (!error && Array.isArray(data) && data.length > 0) {
        return (data as unknown as Array<Record<string, unknown>>).map((row) => ({
          id: String(row.id),
          code: String(row.code),
          name: String(row.name),
          regions: Array.isArray(row.regions_json)
            ? (row.regions_json as string[])
            : [],
          flatRateCentavos: Number(row.flat_rate_centavos ?? 0),
          freeShippingThresholdCentavos:
            row.free_shipping_threshold_centavos !== null
              ? Number(row.free_shipping_threshold_centavos)
              : null,
          estimatedDaysMin: Number(row.estimated_days_min ?? 2),
          estimatedDaysMax: Number(row.estimated_days_max ?? 5),
        }));
      }
    } catch {
      // fallback in dev
    }
  }

  return process.env.NODE_ENV !== "production" ? SAMPLE_SHIPPING_ZONES : [];
}

export async function getVtoPresetModels(): Promise<VtoPresetModel[]> {
  if (isSupabaseClientEnvConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("vto_preset_models")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        return (data as unknown as Array<Record<string, unknown>>).map((row) => ({
          id: String(row.id),
          name: String(row.name),
          jewelryType: String(row.jewelry_type) as VtoPresetModel["jewelryType"],
          imageUrl: String(row.image_storage_path),
          skinToneLabel: String(row.skin_tone_label ?? ""),
          anchors:
            typeof row.precomputed_anchors_json === "object" &&
            row.precomputed_anchors_json !== null
              ? (row.precomputed_anchors_json as Record<string, unknown>)
              : {},
        }));
      }
    } catch {
      // fallback in dev
    }
  }

  return process.env.NODE_ENV !== "production" ? SAMPLE_VTO_PRESET_MODELS : [];
}

export async function getProductReviews(
  productId?: string
): Promise<CatalogReview[]> {
  if (isSupabaseClientEnvConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      let query = supabase
        .from("reviews")
        .select(
          "id, product_id, rating, title, body, author_display_name, is_verified_purchase, created_at, profiles ( full_name ), products ( name, slug )"
        )
        .eq("is_approved", true)
        .order("created_at", { ascending: false })
        .limit(20);

      if (productId) {
        query = query.eq("product_id", productId);
      }

      const primaryRes = await query;
      let rows: Array<Record<string, unknown>> | null =
        !primaryRes.error && Array.isArray(primaryRes.data)
          ? (primaryRes.data as unknown as Array<Record<string, unknown>>)
          : null;

      // Graceful fallback if migration 20261216000004 (`author_display_name`) has not been applied yet
      if (primaryRes.error) {
        let fallbackQuery = supabase
          .from("reviews")
          .select(
            "id, product_id, rating, title, body, is_verified_purchase, created_at, profiles ( full_name ), products ( name, slug )"
          )
          .eq("is_approved", true)
          .order("created_at", { ascending: false })
          .limit(20);

        if (productId) {
          fallbackQuery = fallbackQuery.eq("product_id", productId);
        }

        const fallbackRes = await fallbackQuery;
        if (!fallbackRes.error && Array.isArray(fallbackRes.data)) {
          rows = fallbackRes.data as unknown as Array<Record<string, unknown>>;
        }
      }

      if (rows && rows.length > 0) {
        return rows.map((row) => {
          const profile = row.profiles as Record<string, unknown> | null;
          const product = row.products as Record<string, unknown> | null;
          const displayName =
            typeof row.author_display_name === "string" &&
            row.author_display_name.trim().length > 0
              ? row.author_display_name.trim()
              : typeof profile?.full_name === "string" &&
                  profile.full_name.trim().length > 0
                ? profile.full_name.trim()
                : "Verified Client";

          return {
            id: String(row.id),
            productId: String(row.product_id),
            productName: String(product?.name ?? "Fine Jewelry"),
            productSlug: String(product?.slug ?? ""),
            authorName: displayName,
            location: "Philippines",
            rating: Number(row.rating ?? 5),
            title: String(row.title ?? ""),
            body: String(row.body ?? ""),
            isVerifiedPurchase: Boolean(row.is_verified_purchase),
            createdAt: String(row.created_at ?? new Date().toISOString()),
          };
        });
      }
    } catch {
      // fallback below
    }
  }

  if (process.env.NODE_ENV !== "production") {
    return productId
      ? SAMPLE_REVIEWS.filter((r) => r.productId === productId)
      : SAMPLE_REVIEWS;
  }

  return [];
}

function mapSupabaseProductRows(
  rows: Record<string, unknown>[]
): CatalogProduct[] {
  return rows.map((row) => {
    const category = row.categories as Record<string, unknown> | null;
    const rawVariants = (row.product_variants as Array<Record<string, unknown>>) ?? [];
    const rawImages = (row.product_images as Array<Record<string, unknown>>) ?? [];
    const rawCollections = (row.product_collections as Array<Record<string, unknown>>) ?? [];
    const rawVto = ((row.vto_configs as Array<Record<string, unknown>>) ?? []).find(
      (c) => Boolean(c.is_verified)
    );

    const images = [...rawImages]
      .sort(
        (a, b) =>
          Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)) ||
          Number(a.display_order ?? 0) - Number(b.display_order ?? 0)
      )
      .map((img) => ({
        id: String(img.id),
        url: String(img.storage_path),
        alt: String(img.alt_text || row.name),
        variantId: img.variant_id ? String(img.variant_id) : null,
        isPrimary: Boolean(img.is_primary),
      }));

    return {
      id: String(row.id),
      name: String(row.name),
      slug: String(row.slug),
      skuPrefix: String(row.sku_prefix),
      shortDescription: String(row.short_description ?? ""),
      description: String(row.description ?? ""),
      categorySlug: String(category?.slug ?? "rings"),
      categoryName: String(category?.name ?? "Jewelry"),
      collectionSlugs: rawCollections
        .map((c) => {
          const col = c.collections as Record<string, unknown> | null;
          return col?.slug ? String(col.slug) : "";
        })
        .filter(Boolean),
      jewelryType: String(row.jewelry_type) as CatalogProduct["jewelryType"],
      basePriceCentavos: Number(row.base_price_centavos),
      compareAtPriceCentavos:
        row.compare_at_price_centavos !== null
          ? Number(row.compare_at_price_centavos)
          : null,
      materialSummary: String(row.material_summary ?? ""),
      gemstoneSummary: String(row.gemstone_summary ?? ""),
      weightGrams:
        row.weight_grams !== null ? Number(row.weight_grams) : null,
      careInstructions: String(row.care_instructions ?? ""),
      specifications: {
        Material: String(row.material_summary ?? ""),
        Gemstone: String(row.gemstone_summary ?? "None"),
      },
      isBestseller: Boolean(row.is_bestseller),
      isNewArrival: Boolean(row.is_new_arrival),
      isFeatured: Boolean(row.is_featured),
      isVtoEnabled: Boolean(row.is_vto_enabled) && Boolean(rawVto),
      ratingAvg: Number(row.rating_avg ?? 0),
      reviewCount: Number(row.review_count ?? 0),
      popularityScore: Number(row.popularity_score ?? 0),
      status: String(row.status) as CatalogProduct["status"],
      images:
        images.length > 0
          ? images
          : [
              {
                id: `fallback-${String(row.id)}`,
                url: "/images/prod-ring-solitaire.jpg",
                alt: String(row.name),
                isPrimary: true,
              },
            ],
      variants: rawVariants
        .filter((v) => Boolean(v.is_active))
        .sort(
          (a, b) =>
            Number(Boolean(b.is_default)) - Number(Boolean(a.is_default)) ||
            Number(a.price_centavos ?? 0) - Number(b.price_centavos ?? 0)
        )
        .map((v) => ({
          id: String(v.id),
          productId: String(v.product_id),
          sku: String(v.sku),
          title: String(v.title),
          metalType: String(v.metal_type ?? ""),
          metalPurity: String(v.metal_purity ?? ""),
          color: String(v.color ?? ""),
          sizeLabel: String(v.size_label ?? "One Size"),
          lengthCm: v.length_cm !== null ? Number(v.length_cm) : null,
          stoneSpec: v.stone_spec ? String(v.stone_spec) : null,
          priceCentavos: Number(v.price_centavos),
          compareAtPriceCentavos:
            v.compare_at_price_centavos !== null
              ? Number(v.compare_at_price_centavos)
              : null,
          stockQuantity: Number(v.stock_quantity ?? 0),
          reservedQuantity: Number(v.reserved_quantity ?? 0),
          lowStockThreshold: Number(v.low_stock_threshold ?? 3),
          isDefault: Boolean(v.is_default),
        })),
      vtoConfig: rawVto
        ? (() => {
            const meta =
              rawVto.render_metadata_json &&
              typeof rawVto.render_metadata_json === "object"
                ? (rawVto.render_metadata_json as Record<string, unknown>)
                : {};
            return {
              id: String(rawVto.id),
              jewelryType: String(rawVto.jewelry_type) as
                | "earring"
                | "necklace"
                | "ring"
                | "bracelet",
              assetUrl: String(rawVto.asset_storage_path),
              secondaryAssetUrl: rawVto.secondary_asset_storage_path
                ? String(rawVto.secondary_asset_storage_path)
                : null,
              anchorX: Number(rawVto.anchor_x ?? 0.5),
              anchorY: Number(rawVto.anchor_y ?? 0.5),
              defaultScale: Number(rawVto.default_scale ?? 1),
              physicalWidthMm: Number(rawVto.physical_width_mm ?? 20),
              physicalHeightMm:
                typeof meta.physicalHeightMm === "number"
                  ? meta.physicalHeightMm
                  : undefined,
              referenceWidthPx:
                typeof meta.referenceWidthPx === "number"
                  ? meta.referenceWidthPx
                  : undefined,
              referenceHeightPx:
                typeof meta.referenceHeightPx === "number"
                  ? meta.referenceHeightPx
                  : undefined,
              rotationOffsetDeg: Number(rawVto.rotation_offset_deg ?? 0),
              offsetXNorm: Number(rawVto.offset_x_norm ?? 0),
              offsetYNorm: Number(rawVto.offset_y_norm ?? 0),
              bilateralMode:
                (rawVto.bilateral_mode as
                  | "pair_mirrored"
                  | "pair_distinct"
                  | "single") ?? "pair_mirrored",
              earringStyle:
                meta.earringStyle === "stud" ||
                meta.earringStyle === "hoop" ||
                meta.earringStyle === "drop"
                  ? meta.earringStyle
                  : undefined,
              necklaceDropRatio:
                rawVto.necklace_drop_ratio !== null
                  ? Number(rawVto.necklace_drop_ratio)
                  : undefined,
              defaultFinger:
                (rawVto.default_finger as
                  | "ring"
                  | "index"
                  | "middle"
                  | "pinky") ?? "ring",
              materialType:
                meta.materialType === "yellow-gold" ||
                meta.materialType === "champagne-gold" ||
                meta.materialType === "rose-gold" ||
                meta.materialType === "platinum" ||
                meta.materialType === "pearl-gold"
                  ? meta.materialType
                  : undefined,
              wrapShading:
                typeof meta.wrapShading === "boolean"
                  ? meta.wrapShading
                  : undefined,
              archFactor:
                typeof meta.archFactor === "number"
                  ? meta.archFactor
                  : undefined,
              wrapStrength:
                typeof meta.wrapStrength === "number"
                  ? meta.wrapStrength
                  : undefined,
              centerRigidSpan:
                typeof meta.centerRigidSpan === "number"
                  ? meta.centerRigidSpan
                  : undefined,
              raisedSetting:
                typeof meta.raisedSetting === "boolean"
                  ? meta.raisedSetting
                  : undefined,
            };
          })()
        : null,
      createdAt: String(row.created_at ?? new Date().toISOString()),
    };
  });
}
