import {
  getAvailableStock,
  type CatalogFilterParams,
  type CatalogProduct,
} from "@/types/catalog";

export function filterAndSortCatalogProducts(
  products: readonly CatalogProduct[],
  filters: CatalogFilterParams
): CatalogProduct[] {
  const q = filters.query?.trim().toLowerCase() ?? "";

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

    if (filters.material && filters.material !== "all") {
      const m = filters.material.toLowerCase();
      const matchesMaterial =
        product.materialSummary.toLowerCase().includes(m) ||
        product.variants.some((v) => v.metalType.toLowerCase() === m);
      if (!matchesMaterial) return false;
    }

    if (filters.color && filters.color !== "all") {
      const c = filters.color.toLowerCase();
      const matchesColor = product.variants.some(
        (v) => v.color.toLowerCase() === c
      );
      if (!matchesColor) return false;
    }

    if (filters.size && filters.size !== "all") {
      const s = filters.size.toLowerCase();
      const matchesSize = product.variants.some(
        (v) => v.sizeLabel.toLowerCase() === s
      );
      if (!matchesSize) return false;
    }

    if (
      typeof filters.minPriceCentavos === "number" &&
      product.basePriceCentavos < filters.minPriceCentavos
    ) {
      return false;
    }

    if (
      typeof filters.maxPriceCentavos === "number" &&
      product.basePriceCentavos > filters.maxPriceCentavos
    ) {
      return false;
    }

    if (filters.inStockOnly) {
      const hasStock = product.variants.some((v) => getAvailableStock(v) > 0);
      if (!hasStock) return false;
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

    if (q) {
      const haystack = [
        product.name,
        product.shortDescription,
        product.categoryName,
        product.materialSummary,
        product.gemstoneSummary,
        ...product.variants.map((v) => `${v.title} ${v.color} ${v.metalType}`),
      ]
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(q)) return false;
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
    materials: Array.from(materials).sort(),
    colors: Array.from(colors).sort(),
    sizes: Array.from(sizes).sort(),
  };
}
