import {
  getAvailableStock,
  type CatalogFilterParams,
  type CatalogProduct,
} from "@/types/catalog";

export function filterAndSortCatalogProducts(
  products: readonly CatalogProduct[],
  filters: CatalogFilterParams
): CatalogProduct[] {
  const tokens = (filters.query ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const hasMaterial = Boolean(filters.material && filters.material !== "all");
  const hasColor = Boolean(filters.color && filters.color !== "all");
  const hasSize = Boolean(filters.size && filters.size !== "all");
  const hasMinPrice = typeof filters.minPriceCentavos === "number";
  const hasMaxPrice = typeof filters.maxPriceCentavos === "number";
  const hasVariantFilter =
    hasMaterial ||
    hasColor ||
    hasSize ||
    hasMinPrice ||
    hasMaxPrice ||
    Boolean(filters.inStockOnly);

  const materialQuery = filters.material?.toLowerCase() ?? "";
  const colorQuery = filters.color?.toLowerCase() ?? "";
  const sizeQuery = filters.size?.toLowerCase() ?? "";

  const filtered = products.filter((product) => {
    if (filters.category && filters.category !== "all") {
      if (product.categorySlug !== filters.category) return false;
    }

    if (filters.collection && filters.collection !== "all") {
      if (!product.collectionSlugs.includes(filters.collection)) return false;
    }

    if (filters.jewelryType && filters.jewelryType !== "all") {
      if (product.jewelryType !== filters.jewelryType) return false;
    }

    if (hasVariantFilter) {
      // Match compound variant facets on the SAME variant so impossible combinations
      // (e.g., Platinum + Size 7 when only White Gold has Size 7) are not falsely matched.
      const productMaterialMatch =
        hasMaterial &&
        product.materialSummary.toLowerCase().includes(materialQuery);

      const hasMatchingVariant = product.variants.some((v) => {
        if (
          hasMaterial &&
          v.metalType.toLowerCase() !== materialQuery &&
          !productMaterialMatch
        ) {
          return false;
        }
        if (hasColor && v.color.toLowerCase() !== colorQuery) {
          return false;
        }
        if (hasSize && v.sizeLabel.toLowerCase() !== sizeQuery) {
          return false;
        }
        if (hasMinPrice && v.priceCentavos < (filters.minPriceCentavos as number)) {
          return false;
        }
        if (hasMaxPrice && v.priceCentavos > (filters.maxPriceCentavos as number)) {
          return false;
        }
        if (filters.inStockOnly && getAvailableStock(v) <= 0) {
          return false;
        }
        return true;
      });

      if (!hasMatchingVariant) return false;
    }

    if (filters.bestsellersOnly && !product.isBestseller) {
      return false;
    }

    if (filters.newArrivalsOnly && !product.isNewArrival) {
      return false;
    }

    if (filters.vtoOnly && !product.isVtoEnabled) {
      return false;
    }

    if (tokens.length > 0) {
      const haystack = [
        product.name,
        product.skuPrefix,
        product.shortDescription,
        product.categoryName,
        product.materialSummary,
        product.gemstoneSummary,
        ...product.variants.map(
          (v) => `${v.sku} ${v.title} ${v.color} ${v.metalType} ${v.sizeLabel}`
        ),
      ]
        .join(" ")
        .toLowerCase();

      if (!tokens.every((token) => haystack.includes(token))) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  switch (filters.sort ?? "best-selling") {
    case "price-asc":
      sorted.sort((a, b) => a.basePriceCentavos - b.basePriceCentavos);
      break;
    case "price-desc":
      sorted.sort((a, b) => b.basePriceCentavos - a.basePriceCentavos);
      break;
    case "newest":
      sorted.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      break;
    case "most-popular":
      sorted.sort(
        (a, b) =>
          b.popularityScore - a.popularityScore ||
          b.reviewCount - a.reviewCount
      );
      break;
    case "best-selling":
    default:
      sorted.sort(
        (a, b) =>
          Number(b.isBestseller) - Number(a.isBestseller) ||
          b.popularityScore - a.popularityScore
      );
      break;
  }

  return sorted;
}

export function extractCatalogFacets(products: readonly CatalogProduct[]) {
  const materials = new Set<string>();
  const colors = new Set<string>();
  const sizes = new Set<string>();

  for (const product of products) {
    for (const variant of product.variants) {
      if (variant.metalType) materials.add(variant.metalType);
      if (variant.color) colors.add(variant.color);
      if (variant.sizeLabel && variant.sizeLabel !== "One Size") {
        sizes.add(variant.sizeLabel);
      }
    }
  }

  return {
    materials: Array.from(materials).sort((a, b) => a.localeCompare(b)),
    colors: Array.from(colors).sort((a, b) => a.localeCompare(b)),
    sizes: Array.from(sizes).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    ),
  };
}
