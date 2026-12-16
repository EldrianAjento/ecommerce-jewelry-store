"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { Button } from "@/components/ui/button";
import { filterAndSortCatalogProducts } from "@/features/catalog/filter";
import type { CatalogProduct, CatalogSortOption } from "@/types/catalog";

interface BestSellersSectionProps {
  products: CatalogProduct[];
}

const CATEGORY_TABS = [
  { slug: "all", label: "All Best Sellers" },
  { slug: "rings", label: "Rings" },
  { slug: "necklaces", label: "Necklaces" },
  { slug: "earrings", label: "Earrings" },
  { slug: "bracelets", label: "Bracelets" },
  { slug: "pendants", label: "Pendants" },
  { slug: "watches", label: "Watches" },
] as const;

export function BestSellersSection({ products }: BestSellersSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [sort, setSort] = useState<CatalogSortOption>("best-selling");

  const visibleTabs = useMemo(
    () =>
      CATEGORY_TABS.filter(
        (tab) =>
          tab.slug === "all" ||
          products.some((p) => p.categorySlug === tab.slug)
      ),
    [products]
  );

  const displayed = useMemo(() => {
    const filtered = filterAndSortCatalogProducts(products, {
      category: selectedCategory,
      sort,
    });
    return filtered.slice(0, 4);
  }, [products, selectedCategory, sort]);

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col justify-between gap-3.5 border-b border-sand pb-4 sm:gap-4 sm:pb-5 lg:flex-row lg:items-center">
        <div
          role="group"
          aria-label="Filter bestsellers by category"
          className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0"
        >
          {visibleTabs.map((tab) => {
            const active = selectedCategory === tab.slug;
            return (
              <button
                key={tab.slug}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(tab.slug)}
                className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-medium tracking-[0.12em] uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:px-4 sm:text-sm ${
                  active
                    ? "border-obsidian bg-obsidian text-ivory"
                    : "border-sand bg-alabaster text-taupe hover:border-gold hover:text-obsidian"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <label
            htmlFor="bestseller-sort"
            className="text-xs font-medium tracking-[0.14em] text-taupe uppercase"
          >
            Sort
          </label>
          <select
            id="bestseller-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as CatalogSortOption)}
            className="h-10 flex-1 rounded-md border border-sand bg-alabaster px-3 text-sm font-medium text-obsidian focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:h-11 sm:flex-initial sm:px-4"
          >
            <option value="best-selling">Best Selling</option>
            <option value="most-popular">Most Popular</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      {displayed.length === 0 ? (
        <div className="rounded-md border border-sand bg-champagne/40 p-8 text-center sm:p-10">
          <p className="font-serif text-xl text-obsidian">
            No bestsellers in this category yet.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setSelectedCategory("all")}
            className="mt-4 border-gold text-obsidian hover:bg-champagne"
          >
            Show All Best Sellers
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 min-[375px]:gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {displayed.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      <div className="flex justify-center pt-1 sm:pt-2">
        <Button
          asChild
          variant="outline"
          size="lg"
          className="w-full border-obsidian/30 bg-alabaster text-xs font-medium tracking-[0.15em] text-obsidian uppercase hover:border-gold hover:bg-champagne sm:w-auto sm:text-sm"
        >
          <Link href="/best-sellers">
            View All Best Sellers
            <ArrowRight className="ml-2 size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
