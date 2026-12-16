export type JewelryType =
  | "earring"
  | "necklace"
  | "ring"
  | "bracelet"
  | "pendant"
  | "watch"
  | "other";

export type VtoJewelryType = "earring" | "necklace" | "ring" | "bracelet";

export interface CatalogCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  displayOrder: number;
}

export interface CatalogCollection {
  id: string;
  name: string;
  slug: string;
  description: string;
  isFeatured: boolean;
  displayOrder: number;
}

export interface CatalogVariant {
  id: string;
  productId: string;
  sku: string;
  title: string;
  metalType: string;
  metalPurity: string;
  color: string;
  sizeLabel: string;
  lengthCm: number | null;
  stoneSpec: string | null;
  priceCentavos: number;
  compareAtPriceCentavos: number | null;
  stockQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  isDefault: boolean;
}

export interface CatalogImage {
  id: string;
  url: string;
  alt: string;
  variantId?: string | null;
  isPrimary: boolean;
}

export interface CatalogVtoConfig {
  id: string;
  jewelryType: VtoJewelryType;
  assetUrl: string;
  secondaryAssetUrl?: string | null;
  anchorX: number;
  anchorY: number;
  referenceWidthPx?: number;
  referenceHeightPx?: number;
  defaultScale: number;
  physicalWidthMm: number;
  physicalHeightMm?: number;
  rotationOffsetDeg: number;
  offsetXNorm: number;
  offsetYNorm: number;
  bilateralMode?: "pair_mirrored" | "pair_distinct" | "single";
  earringStyle?: "stud" | "hoop" | "drop";
  necklaceDropRatio?: number;
  defaultFinger?: "ring" | "index" | "middle" | "pinky";
  wrapShading?: boolean;
  materialType?:
    | "yellow-gold"
    | "champagne-gold"
    | "rose-gold"
    | "platinum"
    | "pearl-gold";
  archFactor?: number;
  wrapStrength?: number;
  centerRigidSpan?: number;
  raisedSetting?: boolean;
}

export interface CatalogReview {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  authorName: string;
  location: string;
  rating: number;
  title: string;
  body: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface CatalogProduct {
  id: string;
  name: string;
  slug: string;
  skuPrefix: string;
  shortDescription: string;
  description: string;
  categorySlug: string;
  categoryName: string;
  collectionSlugs: string[];
  jewelryType: JewelryType;
  basePriceCentavos: number;
  compareAtPriceCentavos: number | null;
  materialSummary: string;
  gemstoneSummary: string;
  weightGrams: number | null;
  careInstructions: string;
  specifications: Record<string, string>;
  isBestseller: boolean;
  isNewArrival: boolean;
  isFeatured: boolean;
  isVtoEnabled: boolean;
  ratingAvg: number;
  reviewCount: number;
  popularityScore: number;
  status: "draft" | "active" | "archived";
  images: CatalogImage[];
  variants: CatalogVariant[];
  vtoConfig: CatalogVtoConfig | null;
  createdAt: string;
}

export interface VtoPresetModel {
  id: string;
  name: string;
  jewelryType: VtoJewelryType;
  imageUrl: string;
  skinToneLabel: string;
  anchors: Record<string, unknown>;
}

export interface ShippingZone {
  id: string;
  code: string;
  name: string;
  regions: string[];
  flatRateCentavos: number;
  freeShippingThresholdCentavos: number | null;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
}

export interface CouponValidationResult {
  valid: boolean;
  code?: string;
  description?: string;
  discountCentavos: number;
  message: string;
}

export type CatalogSortOption =
  | "best-selling"
  | "newest"
  | "price-asc"
  | "price-desc"
  | "most-popular";

export interface CatalogFilterParams {
  query?: string;
  category?: string;
  collection?: string;
  jewelryType?: string;
  material?: string;
  color?: string;
  size?: string;
  minPriceCentavos?: number;
  maxPriceCentavos?: number;
  inStockOnly?: boolean;
  bestsellersOnly?: boolean;
  newArrivalsOnly?: boolean;
  vtoOnly?: boolean;
  sort?: CatalogSortOption;
}

export function getAvailableStock(variant: CatalogVariant): number {
  return Math.max(0, variant.stockQuantity - variant.reservedQuantity);
}
