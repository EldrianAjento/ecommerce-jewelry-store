"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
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
  const { searchOpen, setSearchOpen } = useStore();
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    if (!query.trim()) {
      return products.filter((p) => p.isBestseller).slice(0, 5);
    }
    return filterAndSortCatalogProducts(products, { query }).slice(0, 6);
  }, [products, query]);

  return (
    <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
      <DialogContent className="border-sand bg-ivory p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-sand px-6 py-5 text-left">
          <DialogTitle className="font-serif text-[36px] font-medium text-obsidian">
            Search the Atelier
          </DialogTitle>
          <DialogDescription className="text-[17px] text-taupe">
            Search by piece name, gemstone, 18K gold, platinum, or category.
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 pt-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-taupe"
              aria-hidden="true"
            />
            <Input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search solitaire rings, South Sea pearls, earrings, watches..."
              className="h-12 border-sand bg-alabaster pl-11 text-[19px] text-obsidian focus-visible:ring-gold"
            />
          </div>
        </div>

        <div className="max-h-96 overflow-y-auto px-6 py-4">
          <p className="mb-3 text-[16px] font-medium tracking-[0.16em] text-taupe uppercase">
            {query.trim()
              ? `Matching Pieces (${results.length})`
              : "Popular Searches & Best Sellers"}
          </p>

          {results.length === 0 ? (
            <div className="rounded-md border border-sand bg-champagne/40 p-6 text-center">
              <p className="font-serif text-lg text-obsidian">
                No pieces matched “{query}”
              </p>
              <p className="mt-1 text-xs text-taupe">
                Try searching for diamond, pearl, gold, platinum, ring, or hoop.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {results.map((product) => {
                const img =
                  product.images.find((i) => i.isPrimary)?.url ??
                  product.images[0]?.url ??
                  "/images/prod-ring-solitaire.jpg";
                return (
                  <li key={product.id}>
                    <Link
                      href={`/products/${product.slug}`}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center gap-3.5 rounded-md border border-transparent p-2 transition-colors hover:border-sand hover:bg-alabaster"
                    >
                      <div className="relative size-16 shrink-0 overflow-hidden rounded-sm border border-sand bg-champagne/40">
                        <Image
                          src={img}
                          alt={product.name}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif text-[22px] font-medium text-obsidian">
                          {product.name}
                        </p>
                        <p className="truncate text-[17px] text-taupe">
                          {product.categoryName} · {product.materialSummary}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="price-php text-[19px] font-semibold text-obsidian">
                          {formatPhpFromCentavos(product.basePriceCentavos, {
                            trimZeroCentavos: true,
                          })}
                        </p>
                        {product.isVtoEnabled ? (
                          <span className="inline-flex items-center gap-1 text-[14px] text-gold-deep">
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

        <div className="flex items-center justify-between border-t border-sand bg-champagne/40 px-5 py-3 text-xs text-taupe">
          <span>Press Esc to close</span>
          <Link
            href={
              query.trim()
                ? `/shop?q=${encodeURIComponent(query.trim())}`
                : "/shop"
            }
            onClick={() => setSearchOpen(false)}
            className="font-medium text-obsidian underline-offset-4 hover:underline"
          >
            View all in Shop →
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
