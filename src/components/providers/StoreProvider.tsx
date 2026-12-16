"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  SHIPPING_ZONE_CODES,
  type ShippingZoneCode,
} from "@/features/catalog/schemas";
import { validateCouponAction } from "@/features/checkout/coupon-action";
import {
  MAX_CART_ITEM_QUANTITY,
  sanitizeStoredCart,
  type CartItemEntry,
} from "@/lib/cart-storage";
import type { CatalogProduct, CatalogVariant } from "@/types/catalog";

export type { CartItemEntry } from "@/lib/cart-storage";

interface StoreContextValue {
  items: CartItemEntry[];
  wishlistIds: string[];
  totalItems: number;
  subtotalCentavos: number;
  cartDrawerOpen: boolean;
  searchOpen: boolean;
  appliedCouponCode: string | null;
  discountCentavos: number;
  shippingZoneCode: ShippingZoneCode;
  setCartDrawerOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setShippingZoneCode: (code: ShippingZoneCode) => void;
  addToCart: (
    product: CatalogProduct,
    variant: CatalogVariant,
    quantity?: number,
    options?: { openDrawer?: boolean }
  ) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  setAppliedCoupon: (code: string | null, discountCentavos: number) => void;
}

const CART_STORAGE_KEY = "aurelia_cart_v1";
const WISHLIST_STORAGE_KEY = "aurelia_wishlist_v1";
const COUPON_STORAGE_KEY = "kasera_coupon_v1";
const SHIPPING_ZONE_STORAGE_KEY = "kasera_shipping_zone_v1";
const DEFAULT_SHIPPING_ZONE_JSON = '"METRO_MANILA"';
const EMPTY_JSON = "[]";
const MAX_ITEM_QUANTITY = MAX_CART_ITEM_QUANTITY;

const listeners = new Set<() => void>();

function emitStorageChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeStorage(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === CART_STORAGE_KEY ||
      event.key === WISHLIST_STORAGE_KEY ||
      event.key === COUPON_STORAGE_KEY ||
      event.key === SHIPPING_ZONE_STORAGE_KEY ||
      event.key === null
    ) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function readRawKey(key: string): string {
  if (typeof window === "undefined") return EMPTY_JSON;
  try {
    return window.localStorage.getItem(key) ?? EMPTY_JSON;
  } catch {
    return EMPTY_JSON;
  }
}

function writeRawKey(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    emitStorageChange();
  } catch {
    // Ignore storage quota errors gracefully
  }
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({
  children,
  catalogProducts = [],
}: {
  children: ReactNode;
  catalogProducts?: CatalogProduct[];
}) {
  const rawCart = useSyncExternalStore(
    subscribeStorage,
    () => readRawKey(CART_STORAGE_KEY),
    () => EMPTY_JSON
  );
  const rawWishlist = useSyncExternalStore(
    subscribeStorage,
    () => readRawKey(WISHLIST_STORAGE_KEY),
    () => EMPTY_JSON
  );
  const rawCoupon = useSyncExternalStore(
    subscribeStorage,
    () => readRawKey(COUPON_STORAGE_KEY),
    () => "null"
  );
  const rawShippingZone = useSyncExternalStore(
    subscribeStorage,
    () => readRawKey(SHIPPING_ZONE_STORAGE_KEY),
    () => DEFAULT_SHIPPING_ZONE_JSON
  );

  const catalogByProductId = useMemo(
    () => new Map(catalogProducts.map((p) => [p.id, p])),
    [catalogProducts]
  );

  const catalogByVariantId = useMemo(() => {
    const map = new Map<
      string,
      { product: CatalogProduct; variant: CatalogVariant }
    >();
    for (const product of catalogProducts) {
      for (const variant of product.variants) {
        map.set(variant.id, { product, variant });
      }
    }
    return map;
  }, [catalogProducts]);

  const items = useMemo<CartItemEntry[]>(() => {
    const parsed = sanitizeStoredCart(rawCart);
    if (catalogByVariantId.size === 0) {
      return parsed;
    }

    // Reconcile stored entries with live catalog pricing, slugs, images, and stock
    const reconciled: CartItemEntry[] = [];
    for (const entry of parsed) {
      const live = catalogByVariantId.get(entry.variantId);
      if (!live) continue;
      const available = Math.max(
        0,
        live.variant.stockQuantity - live.variant.reservedQuantity
      );
      if (available <= 0) continue;

      const primaryImage =
        live.product.images.find((img) => img.isPrimary)?.url ??
        live.product.images[0]?.url ??
        entry.imageUrl;

      reconciled.push({
        ...entry,
        productId: live.product.id,
        productSlug: live.product.slug,
        productName: live.product.name,
        imageUrl: primaryImage,
        variantTitle: live.variant.title,
        unitPriceCentavos: live.variant.priceCentavos,
        maxStock: available,
        quantity: Math.min(available, MAX_ITEM_QUANTITY, entry.quantity),
      });
    }
    return reconciled;
  }, [rawCart, catalogByVariantId]);

  const wishlistIds = useMemo<string[]>(() => {
    try {
      const parsed = JSON.parse(rawWishlist) as unknown;
      if (!Array.isArray(parsed)) return [];
      const unique = Array.from(
        new Set(parsed.filter((id): id is string => typeof id === "string"))
      );
      if (catalogByProductId.size === 0) return unique;
      return unique.filter((id) => catalogByProductId.has(id));
    } catch {
      return [];
    }
  }, [rawWishlist, catalogByProductId]);

  const persistedCouponCode = useMemo<string | null>(() => {
    try {
      const parsed = JSON.parse(rawCoupon) as unknown;
      return typeof parsed === "string" && parsed.trim().length >= 3
        ? parsed.trim().toUpperCase()
        : null;
    } catch {
      return null;
    }
  }, [rawCoupon]);

  const shippingZoneCode = useMemo<ShippingZoneCode>(() => {
    try {
      const parsed = JSON.parse(rawShippingZone) as unknown;
      if (
        typeof parsed === "string" &&
        (SHIPPING_ZONE_CODES as readonly string[]).includes(parsed)
      ) {
        return parsed as ShippingZoneCode;
      }
      return "METRO_MANILA";
    } catch {
      return "METRO_MANILA";
    }
  }, [rawShippingZone]);

  const [cartDrawerOpen, setCartDrawerOpenRaw] = useState(false);
  const [searchOpen, setSearchOpenRaw] = useState(false);
  const [discountCentavos, setDiscountCentavos] = useState(0);

  const setCartDrawerOpen = useCallback((open: boolean) => {
    setCartDrawerOpenRaw(open);
    if (open) setSearchOpenRaw(false);
  }, []);

  const setSearchOpen = useCallback((open: boolean) => {
    setSearchOpenRaw(open);
    if (open) setCartDrawerOpenRaw(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCartDrawerOpenRaw(false);
        setSearchOpenRaw((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const totalItems = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotalCentavos = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + item.unitPriceCentavos * item.quantity,
        0
      ),
    [items]
  );

  // Automatically re-validate or clear persisted coupon whenever cart subtotal changes
  useEffect(() => {
    if (!persistedCouponCode || subtotalCentavos <= 0) {
      if (persistedCouponCode && subtotalCentavos <= 0) {
        writeRawKey(COUPON_STORAGE_KEY, null);
      }
      return;
    }

    let cancelled = false;
    void validateCouponAction({
      code: persistedCouponCode,
      subtotalCentavos,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.valid) {
          setDiscountCentavos(Math.max(0, res.discountCentavos));
        } else {
          setDiscountCentavos(0);
          writeRawKey(COUPON_STORAGE_KEY, null);
        }
      })
      .catch(() => {
        // Keep current discount temporarily if offline; server enforces authoritatively at checkout
      });

    return () => {
      cancelled = true;
    };
  }, [persistedCouponCode, subtotalCentavos]);

  const addToCart = useCallback(
    (
      product: CatalogProduct,
      variant: CatalogVariant,
      quantity = 1,
      options?: { openDrawer?: boolean }
    ) => {
      const available = Math.max(
        0,
        variant.stockQuantity - variant.reservedQuantity
      );
      if (available <= 0) return;

      const safeQty = Math.max(
        1,
        Math.floor(Number.isFinite(quantity) ? quantity : 1)
      );

      const primaryImage =
        product.images.find((img) => img.isPrimary)?.url ??
        product.images[0]?.url ??
        "/images/prod-ring-solitaire.jpg";

      const current = sanitizeStoredCart(readRawKey(CART_STORAGE_KEY));
      const existing = current.find((item) => item.variantId === variant.id);
      const next = existing
        ? current.map((item) =>
            item.variantId === variant.id
              ? {
                  ...item,
                  quantity: Math.min(
                    available,
                    MAX_ITEM_QUANTITY,
                    item.quantity + safeQty
                  ),
                  unitPriceCentavos: variant.priceCentavos,
                  maxStock: available,
                }
              : item
          )
        : [
            ...current,
            {
              productId: product.id,
              productSlug: product.slug,
              productName: product.name,
              imageUrl: primaryImage,
              variantId: variant.id,
              variantTitle: variant.title,
              metalSummary:
                `${variant.metalPurity} ${variant.metalType}`.trim() ||
                product.materialSummary,
              sizeLabel: variant.sizeLabel,
              unitPriceCentavos: variant.priceCentavos,
              maxStock: available,
              quantity: Math.min(available, MAX_ITEM_QUANTITY, safeQty),
            },
          ];

      writeRawKey(CART_STORAGE_KEY, next);
      if (options?.openDrawer !== false) {
        setSearchOpenRaw(false);
        setCartDrawerOpenRaw(true);
      }
    },
    []
  );

  const updateQuantity = useCallback((variantId: string, quantity: number) => {
    const current = sanitizeStoredCart(readRawKey(CART_STORAGE_KEY));
    const safeQty = Math.floor(Number.isFinite(quantity) ? quantity : 0);

    const next =
      safeQty <= 0
        ? current.filter((item) => item.variantId !== variantId)
        : current.map((item) =>
            item.variantId === variantId
              ? {
                  ...item,
                  quantity: Math.min(item.maxStock, MAX_ITEM_QUANTITY, safeQty),
                }
              : item
          );

    writeRawKey(CART_STORAGE_KEY, next);
  }, []);

  const removeFromCart = useCallback((variantId: string) => {
    const current = sanitizeStoredCart(readRawKey(CART_STORAGE_KEY));
    const next = current.filter((item) => item.variantId !== variantId);
    writeRawKey(CART_STORAGE_KEY, next);
    if (next.length === 0) {
      writeRawKey(COUPON_STORAGE_KEY, null);
      setDiscountCentavos(0);
    }
  }, []);

  const clearCart = useCallback(() => {
    writeRawKey(CART_STORAGE_KEY, []);
    writeRawKey(COUPON_STORAGE_KEY, null);
    setDiscountCentavos(0);
  }, []);

  const toggleWishlist = useCallback((productId: string) => {
    let current: string[] = [];
    try {
      const parsed = JSON.parse(readRawKey(WISHLIST_STORAGE_KEY)) as unknown;
      if (Array.isArray(parsed)) {
        current = parsed.filter((id): id is string => typeof id === "string");
      }
    } catch {
      current = [];
    }

    const next = current.includes(productId)
      ? current.filter((id) => id !== productId)
      : [...current, productId];
    writeRawKey(WISHLIST_STORAGE_KEY, next);
  }, []);

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const setAppliedCoupon = useCallback(
    (code: string | null, discount: number) => {
      writeRawKey(COUPON_STORAGE_KEY, code ? code.trim().toUpperCase() : null);
      setDiscountCentavos(code ? Math.max(0, Math.round(discount)) : 0);
    },
    []
  );

  const setShippingZoneCode = useCallback((code: ShippingZoneCode) => {
    if ((SHIPPING_ZONE_CODES as readonly string[]).includes(code)) {
      writeRawKey(SHIPPING_ZONE_STORAGE_KEY, code);
    }
  }, []);

  const appliedCouponCode = subtotalCentavos > 0 ? persistedCouponCode : null;
  const effectiveDiscountCentavos =
    appliedCouponCode && subtotalCentavos > 0
      ? Math.min(subtotalCentavos, discountCentavos)
      : 0;

  const value = useMemo<StoreContextValue>(
    () => ({
      items,
      wishlistIds,
      totalItems,
      subtotalCentavos,
      cartDrawerOpen,
      searchOpen,
      appliedCouponCode,
      discountCentavos: effectiveDiscountCentavos,
      shippingZoneCode,
      setCartDrawerOpen,
      setSearchOpen,
      setShippingZoneCode,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isWishlisted,
      setAppliedCoupon,
    }),
    [
      items,
      wishlistIds,
      totalItems,
      subtotalCentavos,
      cartDrawerOpen,
      searchOpen,
      appliedCouponCode,
      effectiveDiscountCentavos,
      shippingZoneCode,
      setCartDrawerOpen,
      setSearchOpen,
      setShippingZoneCode,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isWishlisted,
      setAppliedCoupon,
    ]
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside <StoreProvider>");
  }
  return ctx;
}
