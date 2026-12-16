"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  ZoomIn,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { filterAndSortCatalogProducts } from "@/features/catalog/filter";
import { formatPhpFromCentavos } from "@/lib/money";
import {
  getAvailableStock,
  type CatalogCategory,
  type CatalogProduct,
  type CatalogSortOption,
} from "@/types/catalog";

interface SplitProductViewerProps {
  products: CatalogProduct[];
  categories: CatalogCategory[];
  initialProductSlug?: string;
  initialCategory?: string;
}

export function SplitProductViewer({
  products,
  categories,
  initialProductSlug,
  initialCategory = "all",
}: SplitProductViewerProps) {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const leftStageRef = useRef<HTMLDivElement | null>(null);

  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<CatalogSortOption>("best-selling");

  const filteredProducts = useMemo(
    () =>
      filterAndSortCatalogProducts(products, {
        category,
        query,
        sort,
      }),
    [products, category, query, sort]
  );

  const initialProduct =
    products.find((p) => p.slug === initialProductSlug) ??
    filteredProducts[0] ??
    products[0];

  function pickPreferredVariant(product: CatalogProduct | undefined) {
    if (!product) return undefined;
    return (
      product.variants.find((v) => v.isDefault && getAvailableStock(v) > 0) ??
      product.variants.find((v) => getAvailableStock(v) > 0) ??
      product.variants.find((v) => v.isDefault) ??
      product.variants[0]
    );
  }

  const [selectedProductId, setSelectedProductId] = useState<string>(
    initialProduct?.id ?? ""
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    pickPreferredVariant(initialProduct)?.id ?? ""
  );
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number } | null>(
    null
  );
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const selectedProduct =
    products.find((p) => p.id === selectedProductId) ??
    filteredProducts[0] ??
    products[0];

  const selectedVariant =
    selectedProduct?.variants.find((v) => v.id === selectedVariantId) ??
    pickPreferredVariant(selectedProduct);

  useEffect(() => {
    if (!selectedProduct) return;
    const params = new URLSearchParams(window.location.search);
    params.set("product", selectedProduct.slug);
    if (category !== "all") params.set("category", category);
    else params.delete("category");
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?${params.toString()}`
    );
  }, [selectedProduct, category]);

  function selectProduct(product: CatalogProduct) {
    setSelectedProductId(product.id);
    const preferredVar = pickPreferredVariant(product);
    setSelectedVariantId(preferredVar?.id ?? "");
    setActiveImageIdx(0);
    setZoomOrigin(null);

    if (window.innerWidth < 1024 && leftStageRef.current) {
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      leftStageRef.current.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x, y });
  }

  function openLightbox() {
    setZoomOrigin(null);
    setLightboxOpen(true);
  }

  if (!selectedProduct) {
    return (
      <div className="rounded-md border border-sand bg-alabaster p-10 text-center sm:p-12">
        <p className="font-serif text-2xl text-obsidian">
          Catalog is currently empty.
        </p>
      </div>
    );
  }

  const images = selectedProduct.images;
  const activeImage = images[activeImageIdx] ?? images[0];
  const stock = selectedVariant ? getAvailableStock(selectedVariant) : 0;
  const wishlisted = isWishlisted(selectedProduct.id);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,55%)_minmax(0,45%)] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,60%)_minmax(0,40%)] xl:gap-7">
      {/* LEFT PANEL (55% tablet-landscape / 60% desktop; stacked first on mobile) */}
      <div
        ref={leftStageRef}
        className="min-w-0 scroll-mt-20 space-y-5 rounded-md border border-sand bg-alabaster p-4 sm:scroll-mt-24 sm:p-6 lg:sticky lg:top-24 lg:p-7"
      >
        {/* High-res interactive zoom stage */}
        <div
          className="relative aspect-[4/3] w-full overflow-hidden rounded-md border border-sand/80 bg-champagne/45 cursor-zoom-in sm:aspect-square lg:aspect-[5/4]"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setZoomOrigin(null)}
          onClick={openLightbox}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`${selectedProduct.id}-${activeImage?.id ?? 0}`}
              initial={{ opacity: 0.35 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0.35 }}
              transition={{ duration: 0.22 }}
              className="relative size-full"
            >
              {activeImage ? (
                <Image
                  src={activeImage.url}
                  alt={activeImage.alt || selectedProduct.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  style={
                    zoomOrigin
                      ? {
                          transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                          transform: "scale(1.65)",
                        }
                      : undefined
                  }
                  className="object-cover transition-transform duration-150 ease-out"
                />
              ) : null}
            </motion.div>
          </AnimatePresence>

          {/* Badges */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
            {selectedProduct.isBestseller ? (
              <Badge className="bg-obsidian/90 px-2 py-0.5 text-[11px] tracking-[0.12em] text-ivory uppercase sm:text-xs">
                Best Seller
              </Badge>
            ) : null}
            {selectedProduct.isNewArrival ? (
              <Badge className="border border-gold/60 bg-ivory/95 px-2 py-0.5 text-[11px] tracking-[0.12em] text-obsidian uppercase sm:text-xs">
                New Arrival
              </Badge>
            ) : null}
          </div>

          {/* Zoom button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openLightbox();
            }}
            aria-label="Zoom selected jewelry image"
            className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full border border-sand bg-ivory/92 px-3 py-1.5 text-xs font-medium text-obsidian backdrop-blur-sm hover:border-gold"
          >
            <ZoomIn className="size-3.5" aria-hidden="true" />
            Zoom
          </button>

          {/* Prev / Next Gallery Controls */}
          {images.length > 1 ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImageIdx(
                    (idx) => (idx - 1 + images.length) % images.length
                  );
                }}
                aria-label="Previous image"
                className="absolute top-1/2 left-2.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-sand bg-ivory/90 text-obsidian backdrop-blur-sm hover:border-gold hover:bg-alabaster sm:left-3"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImageIdx((idx) => (idx + 1) % images.length);
                }}
                aria-label="Next image"
                className="absolute top-1/2 right-2.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-sand bg-ivory/90 text-obsidian backdrop-blur-sm hover:border-gold hover:bg-alabaster sm:right-3"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>

        {/* Image Gallery Thumbnails */}
        {images.length > 1 ? (
          <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-1">
            {images.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveImageIdx(idx)}
                aria-label={`Select preview image ${idx + 1}`}
                aria-pressed={idx === activeImageIdx}
                className={`relative size-16 shrink-0 overflow-hidden rounded-sm border transition-all sm:size-20 ${
                  idx === activeImageIdx
                    ? "border-gold ring-2 ring-gold/40"
                    : "border-sand opacity-75 hover:opacity-100"
                }`}
              >
                <Image
                  src={img.url}
                  alt={img.alt}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              </button>
            ))}
          </div>
        ) : null}

        {/* Selected Product Information & Variations */}
        <div className="space-y-4 border-t border-sand pt-4 sm:space-y-5 sm:pt-5">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start sm:gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs tracking-[0.15em] text-gold-deep uppercase">
                <span>{selectedProduct.categoryName}</span>
                {selectedProduct.reviewCount > 0 ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className="inline-flex items-center gap-1 tracking-normal text-obsidian"
                      aria-label={`Rated ${selectedProduct.ratingAvg.toFixed(1)} out of 5 from ${selectedProduct.reviewCount} reviews`}
                    >
                      <Star className="size-3.5 fill-gold text-gold" aria-hidden="true" />
                      {selectedProduct.ratingAvg.toFixed(1)} ({selectedProduct.reviewCount})
                    </span>
                  </>
                ) : null}
              </div>
              <h2 className="mt-1 font-display text-fluid-h2 font-medium text-obsidian">
                {selectedProduct.name}
              </h2>
            </div>

            <div className="shrink-0 sm:text-right">
              <p className="price-php text-2xl font-semibold text-obsidian sm:text-3xl">
                {formatPhpFromCentavos(
                  selectedVariant?.priceCentavos ??
                    selectedProduct.basePriceCentavos
                )}
              </p>
              {selectedVariant?.compareAtPriceCentavos ? (
                <p className="price-php text-sm text-taupe line-through">
                  {formatPhpFromCentavos(selectedVariant.compareAtPriceCentavos)}
                </p>
              ) : null}
              <p className="mt-0.5 text-xs text-taupe sm:text-sm">
                {stock > 0 ? `${stock} in stock` : "Sold Out"}
              </p>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-taupe sm:text-base">
            {selectedProduct.shortDescription}
          </p>

          {/* Variations / Sizes */}
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.14em] text-obsidian uppercase">
              Available Variations &amp; Sizes
            </p>
            <div className="flex flex-wrap gap-2">
              {selectedProduct.variants.map((variant) => {
                const varStock = getAvailableStock(variant);
                const isSelected = variant.id === selectedVariant?.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={varStock <= 0}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={`rounded-md border px-3 py-2 text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-45 sm:px-3.5 sm:text-sm ${
                      isSelected
                        ? "border-gold bg-champagne font-medium text-obsidian ring-1 ring-gold"
                        : "border-sand bg-ivory text-taupe hover:border-gold/60 hover:text-obsidian"
                    }`}
                  >
                    {variant.title}
                    {varStock <= 0 ? " (Sold Out)" : ""}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Piece Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1 sm:gap-3">
            <Button
              type="button"
              disabled={!selectedVariant || stock <= 0}
              onClick={() => {
                if (selectedVariant) {
                  addToCart(selectedProduct, selectedVariant, 1);
                }
              }}
              className="h-11 min-w-[180px] flex-1 bg-obsidian text-xs font-medium tracking-[0.14em] text-ivory uppercase hover:bg-obsidian/90 sm:h-12 sm:text-sm"
            >
              <ShoppingBag className="mr-2 size-4" aria-hidden="true" />
              Add Selected to Bag
            </Button>

            {selectedProduct.isVtoEnabled ? (
              <Button
                asChild
                variant="outline"
                className="h-11 border-gold bg-champagne/65 px-4 text-xs font-medium tracking-[0.12em] text-obsidian uppercase hover:bg-champagne sm:h-12 sm:px-5 sm:text-sm"
              >
                <Link
                  href={`/try-on?product=${encodeURIComponent(selectedProduct.slug)}`}
                >
                  <Sparkles
                    className="mr-1.5 size-4 text-gold-deep"
                    aria-hidden="true"
                  />
                  Try On
                </Link>
              </Button>
            ) : null}

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => toggleWishlist(selectedProduct.id)}
              aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
              aria-pressed={wishlisted}
              className="size-11 border-sand bg-ivory hover:border-gold sm:size-12"
            >
              <Heart
                className={`size-4.5 sm:size-5 ${
                  wishlisted ? "fill-gold text-gold" : "text-obsidian"
                }`}
                aria-hidden="true"
              />
            </Button>

            <Button
              asChild
              variant="ghost"
              size="sm"
              className="text-xs text-obsidian hover:bg-champagne sm:text-sm"
            >
              <Link href={`/products/${selectedProduct.slug}`}>
                Full Details
                <ArrowUpRight className="ml-1 size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL: Independently Scrollable Jewelry Catalog */}
      <div className="flex min-w-0 flex-col rounded-md border border-sand bg-alabaster lg:sticky lg:top-24 lg:max-h-[calc(100vh-8rem)]">
        {/* Sticky Right Catalog Filters */}
        <div className="space-y-3 border-b border-sand bg-ivory/95 p-3.5 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-taupe"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Filter viewer catalog"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter catalog..."
                className="h-10 border-sand bg-alabaster pl-9 text-sm text-obsidian focus-visible:ring-gold sm:h-11"
              />
            </div>

            <select
              aria-label="Sort right catalog"
              value={sort}
              onChange={(e) => setSort(e.target.value as CatalogSortOption)}
              className="h-10 rounded-md border border-sand bg-alabaster px-3 text-sm text-obsidian focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:h-11"
            >
              <option value="best-selling">Best Selling</option>
              <option value="newest">Newest</option>
              <option value="price-asc">Price: Low–High</option>
              <option value="price-desc">Price: High–Low</option>
              <option value="most-popular">Most Popular</option>
            </select>
          </div>

          <div
            role="group"
            aria-label="Filter viewer catalog by category"
            className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5"
          >
            <button
              type="button"
              aria-pressed={category === "all"}
              onClick={() => setCategory("all")}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium tracking-wider uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                category === "all"
                  ? "border-obsidian bg-obsidian text-ivory"
                  : "border-sand bg-alabaster text-taupe hover:border-gold hover:text-obsidian"
              }`}
            >
              All ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                aria-pressed={category === cat.slug}
                onClick={() => setCategory(cat.slug)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium tracking-wider uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                  category === cat.slug
                    ? "border-obsidian bg-obsidian text-ivory"
                    : "border-sand bg-alabaster text-taupe hover:border-gold hover:text-obsidian"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Product Grid (2 cols on mobile+, clean fit) */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {filteredProducts.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-serif text-xl text-obsidian">
                No pieces match this filter
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCategory("all");
                  setQuery("");
                }}
                className="mt-3 border-gold text-obsidian"
              >
                Reset Filters
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
              {filteredProducts.map((product) => {
                const isActive = product.id === selectedProduct.id;
                const thumb =
                  product.images.find((i) => i.isPrimary)?.url ??
                  product.images[0]?.url ??
                  "/images/prod-ring-solitaire.jpg";
                const defaultVar = pickPreferredVariant(product);
                const defaultStock = defaultVar
                  ? getAvailableStock(defaultVar)
                  : 0;

                return (
                  <div
                    key={product.id}
                    className={`group flex min-w-0 flex-col overflow-hidden rounded-md border transition-all ${
                      isActive
                        ? "border-gold bg-champagne/45 ring-2 ring-gold/35"
                        : "border-sand bg-ivory/60 hover:border-gold/70 hover:bg-alabaster"
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => selectProduct(product)}
                      className="flex flex-1 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-champagne/45">
                        <Image
                          src={thumb}
                          alt={product.name}
                          fill
                          sizes="(max-width: 640px) 50vw, 240px"
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        {isActive ? (
                          <span className="absolute top-1.5 left-1.5 rounded-full bg-obsidian/90 px-2 py-0.5 text-[10px] font-medium tracking-wider text-ivory uppercase sm:top-2 sm:left-2">
                            Viewing
                          </span>
                        ) : null}
                      </div>

                      <div className="p-2.5 sm:p-3.5">
                        <p className="truncate text-[10px] font-medium tracking-[0.12em] text-gold-deep uppercase sm:text-xs">
                          {product.categoryName}
                        </p>
                        <h3 className="mt-0.5 line-clamp-2 font-serif text-[14px] leading-snug font-medium text-obsidian sm:text-base">
                          {product.name}
                        </h3>
                        <p className="mt-0.5 hidden text-xs text-taupe sm:block">
                          {product.variants.length}{" "}
                          {product.variants.length === 1
                            ? "variation"
                            : "variations"}
                        </p>
                        <p className="price-php mt-1.5 text-sm font-semibold text-obsidian sm:text-base">
                          {formatPhpFromCentavos(product.basePriceCentavos, {
                            trimZeroCentavos: true,
                          })}
                        </p>
                      </div>
                    </button>

                    <div className="mt-auto flex items-center gap-1.5 border-t border-sand/70 p-2 sm:gap-2 sm:p-2.5">
                      <Button
                        type="button"
                        size="sm"
                        disabled={!defaultVar || defaultStock <= 0}
                        aria-label={
                          defaultStock > 0
                            ? `Add ${product.name} to bag`
                            : `${product.name} is sold out`
                        }
                        onClick={() => {
                          if (defaultVar) {
                            addToCart(product, defaultVar, 1);
                          }
                        }}
                        className="h-8 flex-1 bg-obsidian px-2 text-xs text-ivory hover:bg-obsidian/90 disabled:opacity-50 sm:h-9"
                      >
                        <ShoppingBag className="mr-1 size-3.5" aria-hidden="true" />
                        {defaultStock > 0 ? "Add" : "Sold Out"}
                      </Button>

                      {product.isVtoEnabled ? (
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-8 border-gold/60 bg-alabaster px-2 text-xs text-obsidian hover:bg-champagne sm:h-9 sm:px-2.5"
                        >
                          <Link
                            href={`/try-on?product=${encodeURIComponent(product.slug)}`}
                            title="Open in Virtual Try-On Studio"
                            aria-label={`Try on ${product.name}`}
                          >
                            <Sparkles
                              className="size-3.5 text-gold-deep sm:mr-1"
                              aria-hidden="true"
                            />
                            <span className="hidden sm:inline">Try On</span>
                          </Link>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* High-Res Lightbox */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="flex max-h-[90vh] w-[calc(100vw-1.5rem)] flex-col border-sand bg-ivory p-4 sm:max-w-3xl">
          <DialogTitle className="font-serif text-lg font-medium text-obsidian sm:text-xl">
            {selectedProduct.name}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Enlarged preview for {selectedProduct.name}.
          </DialogDescription>
          {activeImage ? (
            <div className="relative mx-auto aspect-square max-h-[70vh] w-full overflow-hidden rounded-md border border-sand bg-champagne/40">
              <Image
                src={activeImage.url}
                alt={activeImage.alt || selectedProduct.name}
                fill
                sizes="(max-width: 768px) 100vw, 768px"
                className="object-contain"
              />
              {images.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx(
                        (idx) => (idx - 1 + images.length) % images.length
                      )
                    }
                    aria-label="Previous image"
                    className="absolute top-1/2 left-3 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-sand bg-ivory/90 text-obsidian hover:border-gold"
                  >
                    <ChevronLeft className="size-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((idx) => (idx + 1) % images.length)
                    }
                    aria-label="Next image"
                    className="absolute top-1/2 right-3 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-sand bg-ivory/90 text-obsidian hover:border-gold"
                  >
                    <ChevronRight className="size-5" aria-hidden="true" />
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
