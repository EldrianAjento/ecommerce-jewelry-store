"use client";

import { useMemo, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Sparkles } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { filterAndSortCatalogProducts } from "@/features/catalog/filter";
import { formatPhpFromCentavos } from "@/lib/money";
import type { CatalogProduct } from "@/types/catalog";

interface SearchDialogProps {
  products: CatalogProduct[];
}

export function SearchDialog({ products }: SearchDialogProps) {
  const router = useRouter();
  const { searchOpen, setSearchOpen } = useStore();
  const [query, setQuery] = useState("");

  const { results, totalMatches } = useMemo(() => {
    if (!query.trim()) {
      const bestsellers = products.filter((p) => p.isBestseller);
      const fallback = (bestsellers.length > 0 ? bestsellers : products).slice(
        0,
        5
      );
      return { results: fallback, totalMatches: fallback.length };
    }
    const allMatches = filterAndSortCatalogProducts(products, { query });
    return {
      results: allMatches.slice(0, 6),
      totalMatches: allMatches.length,
    };
  }, [products, query]);

  function handleOpenChange(open: boolean) {
    setSearchOpen(open);
    if (!open) {
      setQuery("");
    }
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    handleOpenChange(false);
    router.push(
      trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : "/shop"
    );
  }

  return (
    <Dialog open={searchOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[calc(100vw-1.5rem)] border-sand bg-ivory p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-sand px-4 py-4 text-left sm:px-6 sm:py-5">
          <DialogTitle className="font-serif text-2xl font-medium text-obsidian sm:text-3xl">
            Search KASÉRA
          </DialogTitle>
          <DialogDescription className="text-xs text-taupe sm:text-sm">
            Search by piece name, gemstone, 18K gold, platinum, SKU, or category.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSearchSubmit} className="px-4 pt-4 sm:px-6 sm:pt-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-taupe"
              aria-hidden="true"
            />
            <Input
              type="search"
              autoFocus
              aria-label="Search KASÉRA jewelry catalog"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search solitaire rings, South Sea pearls, earrings..."
              className="h-11 border-sand bg-alabaster pl-10 text-sm text-obsidian sm:h-12 sm:text-base focus-visible:ring-gold"
            />
          </div>
        </form>

        <div className="max-h-[55vh] overflow-y-auto px-4 py-3.5 sm:max-h-96 sm:px-6 sm:py-4">
          <p className="mb-2.5 text-xs font-medium tracking-[0.15em] text-taupe uppercase">
            {query.trim()
              ? `Matching Pieces (${totalMatches})`
              : "Popular Searches & Best Sellers"}
          </p>

          {results.length === 0 ? (
            <div className="rounded-md border border-sand bg-champagne/40 p-5 text-center sm:p-6">
              <p className="font-serif text-lg text-obsidian">
                No pieces matched “{query}”
              </p>
              <p className="mt-1 text-xs text-taupe">
                Try searching for diamond, pearl, gold, platinum, ring, or hoop.
              </p>
            </div>
          ) : (
            <ul className="space-y-1.5 sm:space-y-2">
              {results.map((product) => {
                const img =
                  product.images.find((i) => i.isPrimary)?.url ??
                  product.images[0]?.url ??
                  "/images/prod-ring-solitaire.jpg";
                return (
                  <li key={product.id}>
                    <Link
                      href={`/products/${product.slug}`}
                      onClick={() => handleOpenChange(false)}
                      className="flex items-center gap-3 rounded-md border border-transparent p-2 transition-colors hover:border-sand hover:bg-alabaster"
                    >
                      <div className="relative size-12 shrink-0 overflow-hidden rounded-sm border border-sand bg-champagne/40 sm:size-14">
                        <Image
                          src={img}
                          alt={product.name}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif text-base font-medium text-obsidian sm:text-lg">
                          {product.name}
                        </p>
                        <p className="truncate text-xs text-taupe sm:text-sm">
                          {product.categoryName} · {product.materialSummary}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="price-php text-sm font-semibold text-obsidian sm:text-base">
                          {formatPhpFromCentavos(product.basePriceCentavos, {
                            trimZeroCentavos: true,
                          })}
                        </p>
                        {product.isVtoEnabled ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-gold-deep">
                            <Sparkles className="size-2.5" aria-hidden="true" />
                            VTO
                          </span>
                        ) : null}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-sand bg-champagne/40 px-4 py-3 text-xs text-taupe sm:px-6">
          <span>Press Enter to view all · Esc to close</span>
          <Link
            href={
              query.trim()
                ? `/shop?q=${encodeURIComponent(query.trim())}`
                : "/shop"
            }
            onClick={() => handleOpenChange(false)}
            className="font-medium text-obsidian underline-offset-4 hover:underline"
          >
            View all in Shop →
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
