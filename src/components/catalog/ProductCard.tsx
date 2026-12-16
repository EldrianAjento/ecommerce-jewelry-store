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
    product.variants.find((v) => v.isDefault && getAvailableStock(v) > 0) ??
    product.variants.find((v) => getAvailableStock(v) > 0) ??
    product.variants.find((v) => v.isDefault) ??
    product.variants[0];
  const availableStock = defaultVariant ? getAvailableStock(defaultVariant) : 0;
  const uniqueColors = Array.from(
    new Set(product.variants.map((v) => v.color).filter(Boolean))
  );

  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-md border border-sand/85 bg-alabaster transition-all duration-300 hover:border-gold/70 hover:shadow-[0_12px_32px_-16px_rgba(36,34,31,0.14)]">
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
        <div className="pointer-events-none absolute top-2 left-2 flex flex-wrap gap-1 sm:top-3 sm:left-3 sm:gap-1.5">
          {product.isBestseller ? (
            <Badge className="border-0 bg-obsidian/90 px-1.5 py-0.5 text-[10px] font-medium tracking-[0.1em] text-ivory uppercase sm:px-2 sm:text-[11px] sm:tracking-[0.12em]">
              Best Seller
            </Badge>
          ) : null}
          {product.isNewArrival ? (
            <Badge className="border border-gold/50 bg-ivory/95 px-1.5 py-0.5 text-[10px] font-medium tracking-[0.1em] text-obsidian uppercase sm:px-2 sm:text-[11px] sm:tracking-[0.12em]">
              New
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
          className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full border border-sand/90 bg-ivory/92 text-obsidian backdrop-blur-sm transition-colors hover:border-gold hover:bg-alabaster focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:top-3 sm:right-3 sm:size-9"
        >
          <Heart
            className={`size-3.5 transition-colors sm:size-4 ${
              wishlisted ? "fill-gold text-gold" : "text-obsidian/80"
            }`}
            aria-hidden="true"
          />
        </button>

        {/* Bottom-left VTO indicator */}
        {product.isVtoEnabled ? (
          <Link
            href={`/try-on?product=${encodeURIComponent(product.slug)}`}
            aria-label={`Try on ${product.name} virtually`}
            className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full border border-gold/50 bg-ivory/94 px-2 py-0.5 text-[10px] font-medium tracking-[0.1em] text-obsidian uppercase backdrop-blur-sm transition-colors hover:bg-champagne sm:bottom-3 sm:left-3 sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-xs"
          >
            <Sparkles className="size-3 text-gold-deep sm:size-3.5" aria-hidden="true" />
            Try On
          </Link>
        ) : null}
      </div>

      <div
        className={`flex min-w-0 flex-1 flex-col ${
          compact
            ? "p-2.5 min-[375px]:p-3 sm:p-4"
            : "p-2.5 min-[375px]:p-3 sm:p-4 lg:p-5"
        }`}
      >
        <div className="flex items-center justify-between gap-1.5 text-[10.5px] tracking-[0.12em] text-taupe uppercase sm:text-xs">
          <span className="truncate">{product.categoryName}</span>
          {product.reviewCount > 0 ? (
            <span
              className="inline-flex shrink-0 items-center gap-0.5 tracking-normal text-obsidian sm:gap-1"
              aria-label={`Rated ${product.ratingAvg.toFixed(1)} out of 5 based on ${product.reviewCount} reviews`}
            >
              <Star className="size-3 fill-gold text-gold sm:size-3.5" aria-hidden="true" />
              <span className="font-medium">{product.ratingAvg.toFixed(1)}</span>
              <span className="hidden text-taupe sm:inline">({product.reviewCount})</span>
            </span>
          ) : null}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="mt-1.5 line-clamp-2 font-serif text-[15px] leading-snug font-medium text-obsidian transition-colors hover:text-gold-deep focus-visible:outline-none focus-visible:underline min-[375px]:text-[16px] sm:mt-2 sm:text-lg lg:text-xl"
        >
          {product.name}
        </Link>

        {!compact ? (
          <p className="mt-1 hidden line-clamp-2 text-xs leading-relaxed text-taupe sm:block sm:text-sm">
            {product.materialSummary}
            {product.gemstoneSummary ? ` · ${product.gemstoneSummary}` : ""}
          </p>
        ) : null}

        {uniqueColors.length > 0 ? (
          <p className="mt-1.5 hidden text-xs text-taupe md:block">
            {uniqueColors.length}{" "}
            {uniqueColors.length === 1 ? "finish" : "finishes"}:{" "}
            <span className="text-obsidian/80">
              {uniqueColors.slice(0, 2).join(", ")}
              {uniqueColors.length > 2 ? ` +${uniqueColors.length - 2}` : ""}
            </span>
          </p>
        ) : null}

        <div className="mt-auto flex flex-col items-stretch gap-2 pt-3 sm:flex-row sm:items-end sm:justify-between sm:gap-2.5 sm:pt-4">
          <div className="min-w-0">
            <p className="price-php truncate text-[14px] font-semibold text-obsidian min-[375px]:text-[15px] sm:text-base lg:text-lg">
              {formatPhpFromCentavos(product.basePriceCentavos, {
                trimZeroCentavos: true,
              })}
            </p>
            {product.compareAtPriceCentavos ? (
              <p className="price-php truncate text-[11px] text-taupe line-through sm:text-xs">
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
            aria-label={
              availableStock > 0
                ? `Quick add ${product.name} to bag`
                : `${product.name} is sold out`
            }
            onClick={() => {
              if (defaultVariant) {
                addToCart(product, defaultVariant, 1);
              }
            }}
            className="h-9 w-full gap-1.5 bg-obsidian px-2 text-xs font-medium text-ivory hover:bg-obsidian/90 disabled:opacity-50 sm:h-10 sm:w-auto sm:px-3.5 sm:text-sm"
          >
            <ShoppingBag className="size-3.5 shrink-0" aria-hidden="true" />
            {availableStock > 0 ? (
              <span>
                <span className="hidden min-[375px]:inline">Quick </span>Add
              </span>
            ) : (
              "Sold Out"
            )}
          </Button>
        </div>
      </div>
    </article>
  );
}
