"use client";

import { useState, type MouseEvent } from "react";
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
    product.variants.find((v) => v.isDefault) ?? product.variants[0];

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

  const images = product.images;
  const activeImage = images[activeImageIndex] ?? images[0];

  function handlePrevImage() {
    setActiveImageIndex((idx) => (idx - 1 + images.length) % images.length);
  }

  function handleNextImage() {
    setActiveImageIndex((idx) => (idx + 1) % images.length);
  }

  function handleImageMouseMove(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x, y });
  }

  function handleBuyNow() {
    if (!selectedVariant || availableStock <= 0) return;
    addToCart(product, selectedVariant, quantity, { openDrawer: false });
    router.push("/checkout");
  }

  return (
    <div className="space-y-16 lg:space-y-20">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,58%)_minmax(0,42%)] lg:items-start lg:gap-10 xl:gap-12">
        {/* Gallery Column (~58% desktop) */}
        <div className="min-w-0 space-y-4">
          <div
            className="group relative aspect-square overflow-hidden rounded-md border border-sand bg-champagne/45 cursor-zoom-in"
            onMouseMove={handleImageMouseMove}
            onMouseLeave={() => setZoomOrigin(null)}
            onClick={() => setLightboxOpen(true)}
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
                setLightboxOpen(true);
              }}
              aria-label="Open full-screen zoom view"
              className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 rounded-full border border-sand bg-ivory/90 px-3 py-1.5 text-xs font-medium text-obsidian backdrop-blur-sm hover:border-gold"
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
                  className="absolute top-1/2 left-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-sand bg-ivory/90 text-obsidian backdrop-blur-sm transition-colors hover:border-gold hover:bg-alabaster"
                >
                  <ChevronLeft className="size-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNextImage();
                  }}
                  aria-label="Next product image"
                  className="absolute top-1/2 right-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-sand bg-ivory/90 text-obsidian backdrop-blur-sm transition-colors hover:border-gold hover:bg-alabaster"
                >
                  <ChevronRight className="size-5" aria-hidden="true" />
                </button>
              </>
            ) : null}
          </div>

          {images.length > 1 ? (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  aria-label={`View image ${idx + 1} of ${product.name}`}
                  className={`relative size-20 shrink-0 overflow-hidden rounded-sm border transition-all sm:size-24 ${
                    idx === activeImageIndex
                      ? "border-gold ring-2 ring-gold/40"
                      : "border-sand opacity-75 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={img.url}
                    alt={img.alt}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Details & Variations Column (~42% desktop) */}
        <div className="min-w-0 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/categories/${product.categorySlug}`}
                className="text-[16.5px] font-medium tracking-[0.18em] text-gold-deep uppercase hover:underline"
              >
                {product.categoryName}
              </Link>
              {product.isBestseller ? (
                <Badge className="bg-obsidian text-[15px] tracking-[0.14em] text-ivory uppercase">
                  Best Seller
                </Badge>
              ) : null}
              {product.isNewArrival ? (
                <Badge
                  variant="outline"
                  className="border-gold/60 bg-champagne text-[15px] tracking-[0.14em] text-obsidian uppercase"
                >
                  New Arrival
                </Badge>
              ) : null}
            </div>

            <h1 className="font-display text-[48px] leading-[1.1] font-medium text-obsidian sm:text-[56px] lg:text-[60px]">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-center gap-3 text-[18px] text-taupe">
              <span className="inline-flex items-center gap-1 font-medium text-obsidian">
                <Star className="size-4 fill-gold text-gold" aria-hidden="true" />
                {product.ratingAvg.toFixed(2)}
              </span>
              <span>({product.reviewCount} verified reviews)</span>
              <span>·</span>
              <span className="font-mono text-[17px]">{selectedVariant?.sku ?? product.skuPrefix}</span>
            </div>

            <div className="flex flex-wrap items-baseline gap-3 pt-1">
              <p className="price-php text-[36px] font-semibold text-obsidian sm:text-[46px]">
                {formatPhpFromCentavos(
                  selectedVariant?.priceCentavos ?? product.basePriceCentavos
                )}
              </p>
              {selectedVariant?.compareAtPriceCentavos ? (
                <p className="price-php text-[24px] text-taupe line-through">
                  {formatPhpFromCentavos(selectedVariant.compareAtPriceCentavos)}
                </p>
              ) : null}
              <span className="text-[17.5px] text-taupe">VAT inclusive</span>
            </div>

            <p className="text-[19px] leading-relaxed text-taupe sm:text-[20px]">
              {product.description}
            </p>
          </div>

          <Separator className="bg-sand" />

          {/* Variant Picker */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[17px]">
              <span className="font-semibold tracking-[0.15em] text-obsidian uppercase">
                Select Variation
              </span>
              <span className="text-taupe">
                {selectedVariant?.title}
              </span>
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
                    onClick={() => {
                      setSelectedVariantId(variant.id);
                      setQuantity(1);
                    }}
                    className={`flex flex-col items-start rounded-md border px-4 py-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-45 ${
                      selected
                        ? "border-gold bg-champagne/65 ring-1 ring-gold"
                        : "border-sand bg-alabaster hover:border-gold/60"
                    }`}
                  >
                    <span className="text-[18px] font-medium text-obsidian">
                      {variant.color} · {variant.sizeLabel}
                    </span>
                    <span className="mt-1 flex w-full items-center justify-between text-[16.5px] text-taupe">
                      <span>
                        {variant.metalPurity} {variant.metalType}
                      </span>
                      <span className="price-php font-semibold text-obsidian">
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
            <p className="text-[17.5px] font-medium">
              {availableStock > 3 ? (
                <span className="inline-flex items-center gap-1.5 text-emerald">
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  In Stock ({availableStock} ready for insured dispatch)
                </span>
              ) : availableStock > 0 ? (
                <span className="text-amber">
                  Low Stock — Only {availableStock} left in our Makati vault
                </span>
              ) : (
                <span className="text-burgundy">Currently Sold Out</span>
              )}
            </p>
          </div>

          {/* Quantity + Primary CTAs */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <div className="inline-flex h-12 items-center rounded-md border border-sand bg-alabaster">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-full w-11 items-center justify-center text-obsidian hover:bg-champagne"
                >
                  <Minus className="size-4" aria-hidden="true" />
                </button>
                <span className="w-11 text-center text-base font-semibold text-obsidian price-php">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(availableStock || 1, q + 1))
                  }
                  disabled={quantity >= availableStock}
                  aria-label="Increase quantity"
                  className="flex h-full w-11 items-center justify-center text-obsidian hover:bg-champagne disabled:opacity-40"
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
                className="h-12 flex-1 bg-obsidian text-sm font-medium tracking-[0.16em] text-ivory uppercase hover:bg-obsidian/90"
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
                className="size-12 border-sand bg-alabaster hover:border-gold hover:bg-champagne"
              >
                <Heart
                  className={`size-5 ${
                    wishlisted ? "fill-gold text-gold" : "text-obsidian"
                  }`}
                  aria-hidden="true"
                />
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={!selectedVariant || availableStock <= 0}
                onClick={handleBuyNow}
                className="h-12 border-obsidian/40 bg-alabaster text-sm font-medium tracking-[0.16em] text-obsidian uppercase hover:bg-champagne"
              >
                Buy Now
              </Button>

              {product.isVtoEnabled ? (
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-12 border-gold bg-champagne/60 text-sm font-medium tracking-[0.16em] text-obsidian uppercase hover:bg-champagne"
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
                  className="h-12 border-sand bg-alabaster text-sm font-medium tracking-[0.16em] text-obsidian uppercase hover:bg-champagne"
                >
                  <Link href={`/viewer?product=${encodeURIComponent(product.slug)}`}>
                    Compare in Split Viewer
                  </Link>
                </Button>
              )}
            </div>
          </div>

          {/* Assurance & Specifications */}
          <div className="grid grid-cols-1 gap-3 rounded-md border border-sand bg-champagne/40 p-4 text-[17.5px] text-obsidian/85 sm:grid-cols-2">
            <p className="flex items-center gap-2">
              <Truck className="size-4.5 shrink-0 text-gold-deep" aria-hidden="true" />
              Insured PH Door-to-Door Courier
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck className="size-4.5 shrink-0 text-gold-deep" aria-hidden="true" />
              PayMongo Secured · Zero Card Storage
            </p>
          </div>

          <div className="space-y-3 rounded-md border border-sand bg-alabaster p-6 sm:p-7">
            <h2 className="text-[17px] font-semibold tracking-[0.16em] text-obsidian uppercase">
              Specifications &amp; Craftsmanship
            </h2>
            <dl className="divide-y divide-sand/60 text-[18.5px]">
              {Object.entries(product.specifications).map(([key, value]) => (
                <div key={key} className="flex justify-between gap-4 py-3">
                  <dt className="text-taupe">{key}</dt>
                  <dd className="text-right font-medium text-obsidian">
                    {value}
                  </dd>
                </div>
              ))}
              {product.weightGrams ? (
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-taupe">Approx. Weight</dt>
                  <dd className="price-php text-right font-medium text-obsidian">
                    {product.weightGrams.toFixed(1)} g
                  </dd>
                </div>
              ) : null}
            </dl>
            <p className="pt-2 text-[17.5px] leading-relaxed text-taupe">
              <span className="font-medium text-obsidian">Care Guide:</span>{" "}
              {product.careInstructions}
            </p>
          </div>
        </div>
      </div>

      {/* Customer Reviews */}
      <section className="space-y-7 border-t border-sand pt-14">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase">
              Verified Feedback
            </p>
            <h2 className="mt-1.5 font-display text-[40px] font-medium text-obsidian sm:text-[46px]">
              Customer Reviews ({reviews.length})
            </h2>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="border-sand bg-alabaster text-[17px] text-obsidian hover:border-gold"
          >
            <Link href="/account/orders">Write a Verified Purchase Review</Link>
          </Button>
        </div>

        {reviews.length === 0 ? (
          <p className="rounded-md border border-sand bg-alabaster p-8 text-center text-[19px] text-taupe">
            No written reviews for this piece yet. Verified purchasers can submit
            a review from their order history.
          </p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="rounded-md border border-sand bg-alabaster p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 text-gold">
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
                      className="border-emerald/40 text-[15px] text-emerald"
                    >
                      Verified Purchase
                    </Badge>
                  ) : null}
                </div>
                <h3 className="mt-3 font-serif text-[27px] font-medium text-obsidian">
                  {review.title}
                </h3>
                <p className="mt-2 text-[19px] leading-relaxed text-taupe">
                  {review.body}
                </p>
                <p className="mt-4 text-[17px] text-taupe">
                  <span className="font-medium text-obsidian">{review.authorName}</span>{" "}
                  · {review.location}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 ? (
        <section className="space-y-7 border-t border-sand pt-14">
          <div>
            <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase">
              You May Also Admire
            </p>
            <h2 className="mt-1.5 font-display text-[40px] font-medium text-obsidian sm:text-[46px]">
              Related Pieces
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-7">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}

      {/* High-Resolution Lightbox Modal */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="border-sand bg-ivory p-4 sm:max-w-3xl">
          <DialogTitle className="font-serif text-xl font-medium text-obsidian">
            {product.name} — High-Resolution View
          </DialogTitle>
          {activeImage ? (
            <div className="relative aspect-square w-full overflow-hidden rounded-md border border-sand bg-champagne/40">
              <Image
                src={activeImage.url}
                alt={activeImage.alt || product.name}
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
