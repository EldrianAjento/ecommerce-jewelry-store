"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingBag, Sparkles, Star } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPhpFromCentavos } from "@/lib/money";
import { getAvailableStock, type CatalogProduct } from "@/types/catalog";

interface ProductCardProps {
  product: CatalogProduct;
  compact?: boolean;
}

export function ProductCard({ product, compact = false }: ProductCardProps) {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const wishlisted = isWishlisted(product.id);

  const primaryImage =
    product.images.find((img) => img.isPrimary)?.url ??
    product.images[0]?.url ??
    "/images/prod-ring-solitaire.jpg";

  const defaultVariant =
    product.variants.find((v) => v.isDefault) ?? product.variants[0];
  const availableStock = defaultVariant ? getAvailableStock(defaultVariant) : 0;
  const uniqueColors = Array.from(
    new Set(product.variants.map((v) => v.color).filter(Boolean))
  );

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-md border border-sand/85 bg-alabaster transition-all duration-300 hover:border-gold/70 hover:shadow-[0_12px_32px_-16px_rgba(36,34,31,0.14)]">
      <div className="relative aspect-square overflow-hidden bg-champagne/45">
        <Link
          href={`/products/${product.slug}`}
          className="block size-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <Image
            src={primaryImage}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        </Link>

        {/* Top-left refined status labels */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 sm:top-3 sm:left-3">
          {product.isBestseller ? (
            <Badge className="border-0 bg-obsidian/90 px-2.5 py-0.5 text-[14px] font-medium tracking-[0.14em] text-ivory uppercase sm:text-[15px]">
              Best Seller
            </Badge>
          ) : null}
          {product.isNewArrival ? (
            <Badge className="border border-gold/50 bg-ivory/95 px-2.5 py-0.5 text-[14px] font-medium tracking-[0.14em] text-obsidian uppercase sm:text-[15px]">
              New Arrival
            </Badge>
          ) : null}
        </div>

        {/* Top-right wishlist button */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={
            wishlisted
              ? `Remove ${product.name} from wishlist`
              : `Add ${product.name} to wishlist`
          }
          aria-pressed={wishlisted}
          className="absolute top-2.5 right-2.5 flex size-9 items-center justify-center rounded-full border border-sand/90 bg-ivory/92 text-obsidian backdrop-blur-sm transition-colors hover:border-gold hover:bg-alabaster focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:top-3 sm:right-3"
        >
          <Heart
            className={`size-4 transition-colors ${
              wishlisted ? "fill-gold text-gold" : "text-obsidian/80"
            }`}
            aria-hidden="true"
          />
        </button>

        {/* Bottom-left VTO indicator */}
        {product.isVtoEnabled ? (
          <Link
            href={`/try-on?product=${encodeURIComponent(product.slug)}`}
            className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full border border-gold/50 bg-ivory/94 px-2.5 py-1 text-[14px] font-medium tracking-[0.13em] text-obsidian uppercase backdrop-blur-sm transition-colors hover:bg-champagne sm:bottom-3 sm:left-3 sm:px-3 sm:text-[15px]"
          >
            <Sparkles className="size-3.5 text-gold-deep" aria-hidden="true" />
            Try On
          </Link>
        ) : null}
      </div>

      <div className={`flex flex-1 flex-col ${compact ? "p-3.5 sm:p-4" : "p-3.5 sm:p-5 lg:p-6"}`}>
        <div className="flex items-center justify-between gap-2 text-[15px] tracking-[0.14em] text-taupe uppercase sm:text-[16px]">
          <span className="truncate">{product.categoryName}</span>
          {product.reviewCount > 0 ? (
            <span className="inline-flex shrink-0 items-center gap-1 tracking-normal text-obsidian">
              <Star className="size-3.5 fill-gold text-gold" aria-hidden="true" />
              <span className="font-medium">{product.ratingAvg.toFixed(1)}</span>
              <span className="hidden text-taupe sm:inline">({product.reviewCount})</span>
            </span>
          ) : null}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="mt-2 line-clamp-2 font-serif text-[20px] leading-snug font-medium text-obsidian transition-colors hover:text-gold-deep focus-visible:outline-none focus-visible:underline sm:text-[24px]"
        >
          {product.name}
        </Link>

        {!compact ? (
          <p className="mt-1.5 line-clamp-2 text-[16.5px] leading-relaxed text-taupe sm:text-[17.5px]">
            {product.materialSummary}
            {product.gemstoneSummary ? ` · ${product.gemstoneSummary}` : ""}
          </p>
        ) : null}

        {uniqueColors.length > 0 ? (
          <p className="mt-2 hidden text-[16.5px] text-taupe sm:block">
            {uniqueColors.length}{" "}
            {uniqueColors.length === 1 ? "finish" : "finishes"}:{" "}
            <span className="text-obsidian/80">
              {uniqueColors.slice(0, 2).join(", ")}
              {uniqueColors.length > 2 ? ` +${uniqueColors.length - 2}` : ""}
            </span>
          </p>
        ) : null}

        <div className="mt-auto flex flex-col items-stretch gap-2.5 pt-4 sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:pt-5">
          <div>
            <p className="price-php text-[19px] font-semibold text-obsidian sm:text-[22px]">
              {formatPhpFromCentavos(product.basePriceCentavos, {
                trimZeroCentavos: true,
              })}
            </p>
            {product.compareAtPriceCentavos ? (
              <p className="price-php text-[16.5px] text-taupe line-through sm:text-[17px]">
                {formatPhpFromCentavos(product.compareAtPriceCentavos, {
                  trimZeroCentavos: true,
                })}
              </p>
            ) : null}
          </div>

          <Button
            type="button"
            size="sm"
            disabled={!defaultVariant || availableStock <= 0}
            onClick={() => {
              if (defaultVariant) {
                addToCart(product, defaultVariant, 1);
              }
            }}
            className="h-10 w-full gap-1.5 bg-obsidian px-2.5 text-[16px] font-medium text-ivory hover:bg-obsidian/90 disabled:opacity-50 sm:h-11 sm:w-auto sm:px-4 sm:text-[17px]"
          >
            <ShoppingBag className="size-3.5 sm:size-4" aria-hidden="true" />
            {availableStock > 0 ? "Quick Add" : "Sold Out"}
          </Button>
        </div>
      </div>
    </article>
  );
}
