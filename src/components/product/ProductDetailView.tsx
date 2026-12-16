"use client";

import { useState, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  ZoomIn,
} from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { useStore } from "@/components/providers/StoreProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { formatPhpFromCentavos } from "@/lib/money";
import {
  getAvailableStock,
  type CatalogProduct,
  type CatalogReview,
} from "@/types/catalog";

interface ProductDetailViewProps {
  product: CatalogProduct;
  reviews: CatalogReview[];
  relatedProducts: CatalogProduct[];
}

export function ProductDetailView({
  product,
  reviews,
  relatedProducts,
}: ProductDetailViewProps) {
  const router = useRouter();
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const wishlisted = isWishlisted(product.id);

  const defaultVariant =
    product.variants.find((v) => v.isDefault && getAvailableStock(v) > 0) ??
    product.variants.find((v) => getAvailableStock(v) > 0) ??
    product.variants.find((v) => v.isDefault) ??
    product.variants[0];

  const [selectedVariantId, setSelectedVariantId] = useState(
    defaultVariant?.id ?? ""
  );
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number } | null>(
    null
  );
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? defaultVariant;
  const availableStock = selectedVariant ? getAvailableStock(selectedVariant) : 0;
  const maxSelectableQty = Math.min(20, availableStock);
  const lowStockThreshold = selectedVariant?.lowStockThreshold ?? 3;

  const images = product.images;
  const activeImage = images[activeImageIndex] ?? images[0];

  function handlePrevImage() {
    setActiveImageIndex((idx) => (idx - 1 + images.length) % images.length);
  }

  function handleNextImage() {
    setActiveImageIndex((idx) => (idx + 1) % images.length);
  }

  function handleImagePointerMove(event: PointerEvent<HTMLDivElement>) {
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

  function handleBuyNow() {
    if (!selectedVariant || availableStock <= 0) return;
    addToCart(product, selectedVariant, quantity, { openDrawer: false });
    router.push("/checkout");
  }

  return (
    <div className="space-y-12 sm:space-y-16 lg:space-y-20">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,55%)_minmax(0,45%)] lg:items-start lg:gap-10 xl:grid-cols-[minmax(0,58%)_minmax(0,42%)] xl:gap-12">
        {/* Gallery Column (~55–58% desktop) */}
        <div className="min-w-0 space-y-3.5 sm:space-y-4">
          <div
            className="group relative aspect-square overflow-hidden rounded-md border border-sand bg-champagne/45 cursor-zoom-in"
            onPointerMove={handleImagePointerMove}
            onPointerLeave={() => setZoomOrigin(null)}
            onClick={openLightbox}
          >
            {activeImage ? (
              <Image
                src={activeImage.url}
                alt={activeImage.alt || product.name}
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
                className="object-cover transition-transform duration-200 ease-out"
              />
            ) : null}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openLightbox();
              }}
              aria-label="Open full-screen zoom view"
              className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full border border-sand bg-ivory/90 px-3 py-1.5 text-xs font-medium text-obsidian backdrop-blur-sm hover:border-gold sm:right-4 sm:bottom-4"
            >
              <ZoomIn className="size-3.5" aria-hidden="true" />
              Zoom
            </button>

            {images.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrevImage();
                  }}
                  aria-label="Previous product image"
                  className="absolute top-1/2 left-2.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-sand bg-ivory/90 text-obsidian backdrop-blur-sm transition-colors hover:border-gold hover:bg-alabaster sm:left-3 sm:size-10"
                >
                  <ChevronLeft className="size-4 sm:size-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNextImage();
                  }}
                  aria-label="Next product image"
                  className="absolute top-1/2 right-2.5 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-sand bg-ivory/90 text-obsidian backdrop-blur-sm transition-colors hover:border-gold hover:bg-alabaster sm:right-3 sm:size-10"
                >
                  <ChevronRight className="size-4 sm:size-5" aria-hidden="true" />
                </button>
              </>
            ) : null}
          </div>

          {images.length > 1 ? (
            <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 sm:gap-3">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  aria-label={`View image ${idx + 1} of ${product.name}`}
                  aria-pressed={idx === activeImageIndex}
                  className={`relative size-16 shrink-0 overflow-hidden rounded-sm border transition-all sm:size-22 ${
                    idx === activeImageIndex
                      ? "border-gold ring-2 ring-gold/40"
                      : "border-sand opacity-75 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={img.url}
                    alt={img.alt}
                    fill
                    sizes="88px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Details & Variations Column (~42–45% desktop) */}
        <div className="min-w-0 space-y-5 sm:space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/categories/${product.categorySlug}`}
                className="text-xs font-medium tracking-[0.18em] text-gold-deep uppercase hover:underline sm:text-sm"
              >
                {product.categoryName}
              </Link>
              {product.isBestseller ? (
                <Badge className="bg-obsidian text-xs tracking-[0.12em] text-ivory uppercase">
                  Best Seller
                </Badge>
              ) : null}
              {product.isNewArrival ? (
                <Badge
                  variant="outline"
                  className="border-gold/60 bg-champagne text-xs tracking-[0.12em] text-obsidian uppercase"
                >
                  New Arrival
                </Badge>
              ) : null}
            </div>

            <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-center gap-2.5 text-xs text-taupe sm:gap-3 sm:text-sm">
              {product.reviewCount > 0 ? (
                <>
                  <span
                    className="inline-flex items-center gap-1 font-medium text-obsidian"
                    aria-label={`Rated ${product.ratingAvg.toFixed(2)} out of 5 based on ${product.reviewCount} verified reviews`}
                  >
                    <Star className="size-4 fill-gold text-gold" aria-hidden="true" />
                    {product.ratingAvg.toFixed(2)}
                  </span>
                  <span>({product.reviewCount} verified reviews)</span>
                  <span aria-hidden="true">·</span>
                </>
              ) : null}
              <span className="font-mono text-xs sm:text-sm">
                {selectedVariant?.sku ?? product.skuPrefix}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5 pt-1 sm:gap-3">
              <p className="price-php text-2xl font-semibold text-obsidian sm:text-3xl lg:text-4xl">
                {formatPhpFromCentavos(
                  selectedVariant?.priceCentavos ?? product.basePriceCentavos
                )}
              </p>
              {selectedVariant?.compareAtPriceCentavos ? (
                <p className="price-php text-lg text-taupe line-through sm:text-xl">
                  {formatPhpFromCentavos(selectedVariant.compareAtPriceCentavos)}
                </p>
              ) : null}
              <span className="text-xs text-taupe sm:text-sm">VAT inclusive</span>
            </div>

            <p className="text-sm leading-relaxed text-taupe sm:text-base">
              {product.description}
            </p>
          </div>

          <Separator className="bg-sand" />

          {/* Variant Picker */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-semibold tracking-[0.14em] text-obsidian uppercase">
                Select Variation
              </span>
              <span className="text-taupe">{selectedVariant?.title}</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {product.variants.map((variant) => {
                const stock = getAvailableStock(variant);
                const selected = variant.id === selectedVariant?.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={stock <= 0}
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedVariantId(variant.id);
                      setQuantity(1);
                    }}
                    className={`flex flex-col items-start rounded-md border px-3.5 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-45 sm:px-4 sm:py-3 ${
                      selected
                        ? "border-gold bg-champagne/65 ring-1 ring-gold"
                        : "border-sand bg-alabaster hover:border-gold/60"
                    }`}
                  >
                    <span className="text-sm font-medium text-obsidian sm:text-base">
                      {variant.color} · {variant.sizeLabel}
                      {stock <= 0 ? " (Sold Out)" : ""}
                    </span>
                    <span className="mt-1 flex w-full items-center justify-between gap-2 text-xs text-taupe sm:text-sm">
                      <span className="truncate">
                        {variant.metalPurity} {variant.metalType}
                      </span>
                      <span className="price-php shrink-0 font-semibold text-obsidian">
                        {formatPhpFromCentavos(variant.priceCentavos, {
                          trimZeroCentavos: true,
                        })}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live stock state */}
            <p className="text-xs font-medium sm:text-sm">
              {availableStock > lowStockThreshold ? (
                <span className="inline-flex items-center gap-1.5 text-emerald">
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                  In Stock ({availableStock} ready for insured dispatch)
                </span>
              ) : availableStock > 0 ? (
                <span className="text-amber">
                  Low Stock — Only {availableStock} left in our KASÉRA vault
                </span>
              ) : (
                <span className="text-burgundy">Currently Sold Out</span>
              )}
            </p>
          </div>

          {/* Quantity + Primary CTAs */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <div className="inline-flex h-11 items-center rounded-md border border-sand bg-alabaster sm:h-12">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1 || availableStock <= 0}
                  aria-label="Decrease quantity"
                  className="flex h-full w-10 items-center justify-center text-obsidian hover:bg-champagne disabled:opacity-40 sm:w-11"
                >
                  <Minus className="size-4" aria-hidden="true" />
                </button>
                <span className="price-php w-9 text-center text-sm font-semibold text-obsidian sm:w-11 sm:text-base">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(maxSelectableQty || 1, q + 1))
                  }
                  disabled={quantity >= maxSelectableQty}
                  aria-label="Increase quantity"
                  className="flex h-full w-10 items-center justify-center text-obsidian hover:bg-champagne disabled:opacity-40 sm:w-11"
                >
                  <Plus className="size-4" aria-hidden="true" />
                </button>
              </div>

              <Button
                type="button"
                size="lg"
                disabled={!selectedVariant || availableStock <= 0}
                onClick={() => {
                  if (selectedVariant) {
                    addToCart(product, selectedVariant, quantity);
                  }
                }}
                className="h-11 min-w-[140px] flex-1 bg-obsidian text-xs font-medium tracking-[0.14em] text-ivory uppercase hover:bg-obsidian/90 sm:h-12 sm:text-sm"
              >
                <ShoppingBag className="mr-2 size-4" aria-hidden="true" />
                Add to Cart
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => toggleWishlist(product.id)}
                aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
                aria-pressed={wishlisted}
                className="size-11 border-sand bg-alabaster hover:border-gold hover:bg-champagne sm:size-12"
              >
                <Heart
                  className={`size-5 ${
                    wishlisted ? "fill-gold text-gold" : "text-obsidian"
                  }`}
                  aria-hidden="true"
                />
              </Button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={!selectedVariant || availableStock <= 0}
                onClick={handleBuyNow}
                className="h-11 border-obsidian/40 bg-alabaster text-xs font-medium tracking-[0.14em] text-obsidian uppercase hover:bg-champagne sm:h-12 sm:text-sm"
              >
                Buy Now
              </Button>

              {product.isVtoEnabled ? (
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-11 border-gold bg-champagne/60 text-xs font-medium tracking-[0.14em] text-obsidian uppercase hover:bg-champagne sm:h-12 sm:text-sm"
                >
                  <Link href={`/try-on?product=${encodeURIComponent(product.slug)}`}>
                    <Sparkles className="mr-2 size-4 text-gold-deep" aria-hidden="true" />
                    Try It On Virtually
                  </Link>
                </Button>
              ) : (
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-11 border-sand bg-alabaster text-xs font-medium tracking-[0.14em] text-obsidian uppercase hover:bg-champagne sm:h-12 sm:text-sm"
                >
                  <Link href={`/viewer?product=${encodeURIComponent(product.slug)}`}>
                    Compare in Split Viewer
                  </Link>
                </Button>
              )}
            </div>
          </div>

          {/* Assurance & Specifications */}
          <div className="grid grid-cols-1 gap-2.5 rounded-md border border-sand bg-champagne/40 p-3.5 text-xs text-obsidian/85 sm:grid-cols-2 sm:p-4 sm:text-sm">
            <p className="flex items-center gap-2">
              <Truck className="size-4 shrink-0 text-gold-deep" aria-hidden="true" />
              Insured PH Door-to-Door Courier
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck className="size-4 shrink-0 text-gold-deep" aria-hidden="true" />
              PayMongo Secured · Zero Card Storage
            </p>
          </div>

          <div className="space-y-3 rounded-md border border-sand bg-alabaster p-4 sm:p-6">
            <h2 className="text-xs font-semibold tracking-[0.16em] text-obsidian uppercase sm:text-sm">
              Specifications &amp; Craftsmanship
            </h2>
            <dl className="divide-y divide-sand/60 text-sm sm:text-base">
              {Object.entries(product.specifications).map(([key, value]) => (
                <div key={key} className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-taupe">{key}</dt>
                  <dd className="break-words text-right font-medium text-obsidian">
                    {value}
                  </dd>
                </div>
              ))}
              {product.weightGrams ? (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-taupe">Approx. Weight</dt>
                  <dd className="price-php text-right font-medium text-obsidian">
                    {product.weightGrams.toFixed(1)} g
                  </dd>
                </div>
              ) : null}
            </dl>
            <p className="pt-2 text-xs leading-relaxed text-taupe sm:text-sm">
              <span className="font-medium text-obsidian">Care Guide:</span>{" "}
              {product.careInstructions}
            </p>
          </div>
        </div>
      </div>

      {/* Customer Reviews */}
      <section className="space-y-6 border-t border-sand pt-10 sm:pt-14">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-gold-deep uppercase sm:text-sm">
              Verified Feedback
            </p>
            <h2 className="mt-1 font-display text-fluid-h2 font-medium text-obsidian">
              Customer Reviews ({reviews.length})
            </h2>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="w-full border-sand bg-alabaster text-obsidian hover:border-gold sm:w-auto"
          >
            <Link href="/account/orders">Write a Verified Purchase Review</Link>
          </Button>
        </div>

        {reviews.length === 0 ? (
          <p className="rounded-md border border-sand bg-alabaster p-6 text-center text-sm text-taupe sm:p-8 sm:text-base">
            No written reviews for this piece yet. Verified purchasers can submit
            a review from their order history.
          </p>
        ) : (
          <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="rounded-md border border-sand bg-alabaster p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className="flex items-center gap-0.5 text-gold"
                    aria-label={`Rated ${review.rating} out of 5 stars`}
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`size-4 ${
                          i < review.rating ? "fill-gold text-gold" : "text-sand"
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  {review.isVerifiedPurchase ? (
                    <Badge
                      variant="outline"
                      className="border-emerald/40 text-xs text-emerald"
                    >
                      Verified Purchase
                    </Badge>
                  ) : null}
                </div>
                <h3 className="mt-3 font-serif text-xl font-medium text-obsidian sm:text-2xl">
                  {review.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-taupe sm:text-base">
                  {review.body}
                </p>
                <p className="mt-3.5 text-xs text-taupe sm:text-sm">
                  <span className="font-medium text-obsidian">
                    {review.authorName}
                  </span>{" "}
                  · {review.location}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 ? (
        <section className="space-y-6 border-t border-sand pt-10 sm:pt-14">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-gold-deep uppercase sm:text-sm">
              You May Also Admire
            </p>
            <h2 className="mt-1 font-display text-fluid-h2 font-medium text-obsidian">
              Related Pieces
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-2.5 min-[375px]:gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}

      {/* High-Resolution Lightbox Modal */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="flex max-h-[90vh] w-[calc(100vw-1.5rem)] flex-col border-sand bg-ivory p-4 sm:max-w-3xl">
          <DialogTitle className="font-serif text-lg font-medium text-obsidian sm:text-xl">
            {product.name} — High-Resolution View
          </DialogTitle>
          <DialogDescription className="sr-only">
            Enlarged gallery preview for {product.name}.
          </DialogDescription>
          {activeImage ? (
            <div className="relative mx-auto aspect-square max-h-[70vh] w-full overflow-hidden rounded-md border border-sand bg-champagne/40">
              <Image
                src={activeImage.url}
                alt={activeImage.alt || product.name}
                fill
                sizes="(max-width: 768px) 100vw, 768px"
                className="object-contain"
              />
              {images.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={handlePrevImage}
                    aria-label="Previous gallery image"
                    className="absolute top-1/2 left-3 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-sand bg-ivory/90 text-obsidian hover:border-gold"
                  >
                    <ChevronLeft className="size-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextImage}
                    aria-label="Next gallery image"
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
