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
import type { CatalogProduct, CatalogVariant } from "@/types/catalog";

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

interface StoreContextValue {
  items: CartItemEntry[];
  wishlistIds: string[];
  totalItems: number;
  subtotalCentavos: number;
  cartDrawerOpen: boolean;
  searchOpen: boolean;
  appliedCouponCode: string | null;
  discountCentavos: number;
  setCartDrawerOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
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
const EMPTY_JSON = "[]";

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

export function StoreProvider({ children }: { children: ReactNode }) {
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

  const items = useMemo<CartItemEntry[]>(() => {
    try {
      const parsed = JSON.parse(rawCart) as unknown;
      return Array.isArray(parsed) ? (parsed as CartItemEntry[]) : [];
    } catch {
      return [];
    }
  }, [rawCart]);

  const wishlistIds = useMemo<string[]>(() => {
    try {
      const parsed = JSON.parse(rawWishlist) as unknown;
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string")
        : [];
    } catch {
      return [];
    }
  }, [rawWishlist]);

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(
    null
  );
  const [discountCentavos, setDiscountCentavos] = useState(0);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

      const primaryImage =
        product.images.find((img) => img.isPrimary)?.url ??
        product.images[0]?.url ??
        "/images/prod-ring-solitaire.jpg";

      let current: CartItemEntry[] = [];
      try {
        const parsed = JSON.parse(readRawKey(CART_STORAGE_KEY)) as unknown;
        if (Array.isArray(parsed)) current = parsed as CartItemEntry[];
      } catch {
        current = [];
      }

      const existing = current.find((item) => item.variantId === variant.id);
      const next = existing
        ? current.map((item) =>
            item.variantId === variant.id
              ? {
                  ...item,
                  quantity: Math.min(
                    available,
                    Math.min(20, item.quantity + quantity)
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
              quantity: Math.min(available, Math.max(1, quantity)),
            },
          ];

      writeRawKey(CART_STORAGE_KEY, next);
      if (options?.openDrawer !== false) {
        setCartDrawerOpen(true);
      }
    },
    []
  );

  const updateQuantity = useCallback((variantId: string, quantity: number) => {
    let current: CartItemEntry[] = [];
    try {
      const parsed = JSON.parse(readRawKey(CART_STORAGE_KEY)) as unknown;
      if (Array.isArray(parsed)) current = parsed as CartItemEntry[];
    } catch {
      current = [];
    }

    const next =
      quantity <= 0
        ? current.filter((item) => item.variantId !== variantId)
        : current.map((item) =>
            item.variantId === variantId
              ? {
                  ...item,
                  quantity: Math.min(item.maxStock, Math.min(20, quantity)),
                }
              : item
          );

    writeRawKey(CART_STORAGE_KEY, next);
  }, []);

  const removeFromCart = useCallback((variantId: string) => {
    let current: CartItemEntry[] = [];
    try {
      const parsed = JSON.parse(readRawKey(CART_STORAGE_KEY)) as unknown;
      if (Array.isArray(parsed)) current = parsed as CartItemEntry[];
    } catch {
      current = [];
    }
    writeRawKey(
      CART_STORAGE_KEY,
      current.filter((item) => item.variantId !== variantId)
    );
  }, []);

  const clearCart = useCallback(() => {
    writeRawKey(CART_STORAGE_KEY, []);
    setAppliedCouponCode(null);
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
      setAppliedCouponCode(code);
      setDiscountCentavos(Math.max(0, discount));
    },
    []
  );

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

  const value = useMemo<StoreContextValue>(
    () => ({
      items,
      wishlistIds,
      totalItems,
      subtotalCentavos,
      cartDrawerOpen,
      searchOpen,
      appliedCouponCode,
      discountCentavos,
      setCartDrawerOpen,
      setSearchOpen,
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
      discountCentavos,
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
