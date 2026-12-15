"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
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
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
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

  const [selectedProductId, setSelectedProductId] = useState<string>(
    initialProduct?.id ?? ""
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    initialProduct?.variants.find((v) => v.isDefault)?.id ??
      initialProduct?.variants[0]?.id ??
      ""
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
    selectedProduct?.variants.find((v) => v.isDefault) ??
    selectedProduct?.variants[0];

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
    const defaultVar =
      product.variants.find((v) => v.isDefault) ?? product.variants[0];
    setSelectedVariantId(defaultVar?.id ?? "");
    setActiveImageIdx(0);
    setZoomOrigin(null);

    if (window.innerWidth < 1024 && leftStageRef.current) {
      leftStageRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function handleMouseMove(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x, y });
  }

  if (!selectedProduct) {
    return (
      <div className="rounded-md border border-sand bg-alabaster p-12 text-center">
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
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,60%)_minmax(0,40%)] lg:items-start xl:gap-7">
      {/* LEFT PANEL (~60% desktop): Prominent Selected Jewelry Preview (sticky on desktop, first on mobile) */}
      <div
        ref={leftStageRef}
        className="min-w-0 space-y-6 rounded-md border border-sand bg-alabaster p-5 sm:p-6 lg:sticky lg:top-28 lg:p-7"
      >
        {/* High-res interactive zoom stage */}
        <div
          className="relative aspect-[4/3] w-full overflow-hidden rounded-md border border-sand/80 bg-champagne/45 cursor-zoom-in sm:aspect-square lg:aspect-[5/4]"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setZoomOrigin(null)}
          onClick={() => setLightboxOpen(true)}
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
                  sizes="(max-width: 1024px) 100vw, 55vw"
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
          <div className="pointer-events-none absolute top-3.5 left-3.5 flex gap-1.5">
            {selectedProduct.isBestseller ? (
              <Badge className="bg-obsidian/90 text-[14px] tracking-[0.16em] text-ivory uppercase">
                Best Seller
              </Badge>
            ) : null}
            {selectedProduct.isNewArrival ? (
              <Badge className="border border-gold/60 bg-ivory/95 text-[14px] tracking-[0.16em] text-obsidian uppercase">
                New Arrival
              </Badge>
            ) : null}
          </div>

          {/* Zoom button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxOpen(true);
            }}
            aria-label="Zoom selected jewelry image"
            className="absolute right-3.5 bottom-3.5 inline-flex items-center gap-1.5 rounded-full border border-sand bg-ivory/92 px-3 py-1.5 text-xs font-medium text-obsidian backdrop-blur-sm hover:border-gold"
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
                className="absolute top-1/2 left-3 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-sand bg-ivory/90 text-obsidian backdrop-blur-sm hover:border-gold hover:bg-alabaster"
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
                className="absolute top-1/2 right-3 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-sand bg-ivory/90 text-obsidian backdrop-blur-sm hover:border-gold hover:bg-alabaster"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>

        {/* Image Gallery Thumbnails */}
        {images.length > 1 ? (
          <div className="flex items-center gap-3 overflow-x-auto pb-1">
            {images.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveImageIdx(idx)}
                aria-label={`Select preview image ${idx + 1}`}
                className={`relative size-20 shrink-0 overflow-hidden rounded-sm border transition-all ${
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
        <div className="space-y-5 border-t border-sand pt-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs tracking-[0.16em] text-gold-deep uppercase">
                <span>{selectedProduct.categoryName}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 tracking-normal text-obsidian">
                  <Star className="size-3.5 fill-gold text-gold" aria-hidden="true" />
                  {selectedProduct.ratingAvg.toFixed(1)} ({selectedProduct.reviewCount})
                </span>
              </div>
              <h2 className="mt-1.5 font-display text-[36px] leading-tight font-medium text-obsidian sm:text-[46px]">
                {selectedProduct.name}
              </h2>
            </div>

            <div className="text-right">
              <p className="price-php text-[30px] font-semibold text-obsidian sm:text-[36px]">
                {formatPhpFromCentavos(
                  selectedVariant?.priceCentavos ??
                    selectedProduct.basePriceCentavos
                )}
              </p>
              <p className="mt-0.5 text-[17px] text-taupe">
                {stock > 0 ? `${stock} in stock` : "Sold Out"}
              </p>
            </div>
          </div>

          <p className="text-[19px] leading-relaxed text-taupe sm:text-[20px]">
            {selectedProduct.shortDescription}
          </p>

          {/* Variations / Sizes */}
          <div className="space-y-2.5">
            <p className="text-[16.5px] font-semibold tracking-[0.15em] text-obsidian uppercase">
              Available Variations &amp; Sizes
            </p>
            <div className="flex flex-wrap gap-2.5">
              {selectedProduct.variants.map((variant) => {
                const varStock = getAvailableStock(variant);
                const isSelected = variant.id === selectedVariant?.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={varStock <= 0}
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={`rounded-md border px-4 py-2.5 text-[18px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-45 ${
                      isSelected
                        ? "border-gold bg-champagne font-medium text-obsidian ring-1 ring-gold"
                        : "border-sand bg-ivory text-taupe hover:border-gold/60 hover:text-obsidian"
                    }`}
                  >
                    {variant.title}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Piece Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              type="button"
              disabled={!selectedVariant || stock <= 0}
              onClick={() => {
                if (selectedVariant) {
                  addToCart(selectedProduct, selectedVariant, 1);
                }
              }}
              className="h-12 flex-1 bg-obsidian text-sm font-medium tracking-[0.16em] text-ivory uppercase hover:bg-obsidian/90"
            >
              <ShoppingBag className="mr-2 size-4" aria-hidden="true" />
              Add Selected to Bag
            </Button>

            {selectedProduct.isVtoEnabled ? (
              <Button
                asChild
                variant="outline"
                className="h-12 border-gold bg-champagne/65 px-5 text-sm font-medium tracking-[0.14em] text-obsidian uppercase hover:bg-champagne"
              >
                <Link
                  href={`/try-on?product=${encodeURIComponent(selectedProduct.slug)}`}
                >
                  <Sparkles
                    className="mr-1.5 size-4 text-gold-deep"
                    aria-hidden="true"
                  />
                  Virtual Try-On
                </Link>
              </Button>
            ) : null}

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => toggleWishlist(selectedProduct.id)}
              aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
              className="size-12 border-sand bg-ivory hover:border-gold"
            >
              <Heart
                className={`size-5 ${
                  wishlisted ? "fill-gold text-gold" : "text-obsidian"
                }`}
                aria-hidden="true"
              />
            </Button>

            <Button
              asChild
              variant="ghost"
              size="sm"
              className="text-sm text-obsidian hover:bg-champagne"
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
      <div className="flex min-w-0 flex-col rounded-md border border-sand bg-alabaster lg:max-h-[calc(100vh-9rem)]">
        {/* Sticky Right Catalog Filters */}
        <div className="space-y-3.5 border-b border-sand bg-ivory/95 p-5">
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-taupe"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter catalog..."
                className="h-11 border-sand bg-alabaster pl-10 text-sm text-obsidian focus-visible:ring-gold"
              />
            </div>

            <select
              aria-label="Sort right catalog"
              value={sort}
              onChange={(e) => setSort(e.target.value as CatalogSortOption)}
              className="h-11 rounded-md border border-sand bg-alabaster px-3.5 text-sm text-obsidian"
            >
              <option value="best-selling">Best Selling</option>
              <option value="newest">Newest</option>
              <option value="price-asc">Price: Low–High</option>
              <option value="price-desc">Price: High–Low</option>
              <option value="most-popular">Most Popular</option>
            </select>
          </div>

          <div
            role="tablist"
            aria-label="Filter viewer catalog by category"
            className="flex gap-1.5 overflow-x-auto pb-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={category === "all"}
              onClick={() => setCategory("all")}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[16px] font-medium tracking-wider uppercase transition-colors ${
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
                role="tab"
                aria-selected={category === cat.slug}
                onClick={() => setCategory(cat.slug)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[16px] font-medium tracking-wider uppercase transition-colors ${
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

        {/* Scrollable Product Grid */}
        <div className="flex-1 overflow-y-auto p-4">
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filteredProducts.map((product) => {
                const isActive = product.id === selectedProduct.id;
                const thumb =
                  product.images.find((i) => i.isPrimary)?.url ??
                  product.images[0]?.url ??
                  "/images/prod-ring-solitaire.jpg";
                const defaultVar =
                  product.variants.find((v) => v.isDefault) ??
                  product.variants[0];
                const defaultStock = defaultVar
                  ? getAvailableStock(defaultVar)
                  : 0;

                return (
                  <div
                    key={product.id}
                    className={`group flex flex-col overflow-hidden rounded-md border transition-all ${
                      isActive
                        ? "border-gold bg-champagne/45 ring-2 ring-gold/35"
                        : "border-sand bg-ivory/60 hover:border-gold/70 hover:bg-alabaster"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectProduct(product)}
                      className="flex flex-1 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-champagne/45">
                        <Image
                          src={thumb}
                          alt={product.name}
                          fill
                          sizes="(max-width: 640px) 100vw, 240px"
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        {isActive ? (
                          <span className="absolute top-2 left-2 rounded-full bg-obsidian/90 px-2.5 py-0.5 text-[14px] font-medium tracking-wider text-ivory uppercase">
                            Viewing
                          </span>
                        ) : null}
                      </div>

                      <div className="p-4">
                        <p className="text-[15.5px] font-medium tracking-[0.14em] text-gold-deep uppercase">
                          {product.categoryName}
                        </p>
                        <h3 className="mt-1 line-clamp-1 font-serif text-[22px] font-medium text-obsidian">
                          {product.name}
                        </h3>
                        <p className="mt-0.5 text-[16.5px] text-taupe">
                          {product.variants.length}{" "}
                          {product.variants.length === 1
                            ? "variation"
                            : "variations"}
                        </p>
                        <p className="price-php mt-2 text-[20px] font-semibold text-obsidian">
                          {formatPhpFromCentavos(product.basePriceCentavos, {
                            trimZeroCentavos: true,
                          })}
                        </p>
                      </div>
                    </button>

                    <div className="mt-auto flex items-center gap-2 border-t border-sand/70 p-3">
                      <Button
                        type="button"
                        size="sm"
                        disabled={!defaultVar || defaultStock <= 0}
                        onClick={() => {
                          if (defaultVar) {
                            addToCart(product, defaultVar, 1);
                          }
                        }}
                        className="h-10 flex-1 bg-obsidian text-[17px] text-ivory hover:bg-obsidian/90"
                      >
                        <ShoppingBag className="mr-1.5 size-3.5" aria-hidden="true" />
                        Add
                      </Button>

                      {product.isVtoEnabled ? (
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-10 border-gold/60 bg-alabaster px-3.5 text-[17px] text-obsidian hover:bg-champagne"
                        >
                          <Link
                            href={`/try-on?product=${encodeURIComponent(product.slug)}`}
                            title="Open in Virtual Try-On Studio"
                          >
                            <Sparkles
                              className="mr-1 size-3.5 text-gold-deep"
                              aria-hidden="true"
                            />
                            Try On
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
        <DialogContent className="border-sand bg-ivory p-4 sm:max-w-3xl">
          <DialogTitle className="font-serif text-xl font-medium text-obsidian">
            {selectedProduct.name}
          </DialogTitle>
          {activeImage ? (
            <div className="relative aspect-square w-full overflow-hidden rounded-md border border-sand bg-champagne/40">
              <Image
                src={activeImage.url}
                alt={activeImage.alt || selectedProduct.name}
                fill
                sizes="(max-width: 768px) 100vw, 768px"
                className="object-contain"
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
