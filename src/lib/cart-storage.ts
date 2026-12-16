export interface CartItemEntry {
  productId: string;
  productSlug: string;
  productName: string;
  imageUrl: string;
  variantId: string;
  variantTitle: string;
  metalSummary: string;
  sizeLabel: string;
  unitPriceCentavos: number;
  maxStock: number;
  quantity: number;
}

export const MAX_CART_ITEM_QUANTITY = 20;

function isSafeImageUrl(url: string): boolean {
  return url.startsWith("/") || url.startsWith("https://");
}

/**
 * Strictly validates and deduplicates persisted cart entries so corrupted
 * localStorage data can never crash currency formatting or checkout requests.
 */
export function sanitizeStoredCart(rawJson: string): CartItemEntry[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  const deduped = new Map<string, CartItemEntry>();
  for (const candidate of parsed) {
    if (!candidate || typeof candidate !== "object") continue;
    const obj = candidate as Record<string, unknown>;

    const productId =
      typeof obj.productId === "string" ? obj.productId.trim() : "";
    const productSlug =
      typeof obj.productSlug === "string" ? obj.productSlug.trim() : "";
    const productName =
      typeof obj.productName === "string" ? obj.productName.trim() : "";
    const variantId =
      typeof obj.variantId === "string" ? obj.variantId.trim() : "";
    const variantTitle =
      typeof obj.variantTitle === "string" ? obj.variantTitle.trim() : "";
    const metalSummary =
      typeof obj.metalSummary === "string" ? obj.metalSummary.trim() : "";
    const sizeLabel =
      typeof obj.sizeLabel === "string" ? obj.sizeLabel.trim() : "One Size";
    const imageUrlRaw =
      typeof obj.imageUrl === "string" ? obj.imageUrl.trim() : "";
    const imageUrl = isSafeImageUrl(imageUrlRaw)
      ? imageUrlRaw
      : "/images/prod-ring-solitaire.jpg";

    const unitPriceCentavos = Number(obj.unitPriceCentavos);
    const maxStockRaw = Number(obj.maxStock);
    const quantityRaw = Number(obj.quantity);

    if (
      !productId ||
      !productSlug ||
      !productName ||
      !variantId ||
      !Number.isSafeInteger(unitPriceCentavos) ||
      unitPriceCentavos <= 0 ||
      !Number.isFinite(quantityRaw) ||
      quantityRaw < 1
    ) {
      continue;
    }

    const maxStock =
      Number.isFinite(maxStockRaw) && maxStockRaw >= 1
        ? Math.floor(maxStockRaw)
        : MAX_CART_ITEM_QUANTITY;
    const clampedQty = Math.min(
      maxStock,
      MAX_CART_ITEM_QUANTITY,
      Math.max(1, Math.floor(quantityRaw))
    );

    const existing = deduped.get(variantId);
    if (existing) {
      existing.quantity = Math.min(
        maxStock,
        MAX_CART_ITEM_QUANTITY,
        existing.quantity + clampedQty
      );
      existing.maxStock = maxStock;
      existing.unitPriceCentavos = unitPriceCentavos;
    } else {
      deduped.set(variantId, {
        productId,
        productSlug,
        productName,
        imageUrl,
        variantId,
        variantTitle,
        metalSummary,
        sizeLabel,
        unitPriceCentavos,
        maxStock,
        quantity: clampedQty,
      });
    }
  }

  return Array.from(deduped.values());
}
