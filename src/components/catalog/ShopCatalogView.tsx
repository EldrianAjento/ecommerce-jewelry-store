"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Columns2, RotateCcw, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  extractCatalogFacets,
  filterAndSortCatalogProducts,
} from "@/features/catalog/filter";
import { formatPhpFromCentavos } from "@/lib/money";
import type {
  CatalogCategory,
  CatalogCollection,
  CatalogProduct,
  CatalogSortOption,
} from "@/types/catalog";

interface ShopCatalogViewProps {
  products: CatalogProduct[];
  categories: CatalogCategory[];
  collections: CatalogCollection[];
  initialCategory?: string;
  initialCollection?: string;
  initialQuery?: string;
  initialBestsellersOnly?: boolean;
  pageSize?: number;
  lockCategory?: boolean;
  lockCollection?: boolean;
}

const PRICE_RANGES = [
  { id: "all", label: "All Prices (PHP)", min: undefined, max: undefined },
  { id: "under-30k", label: "Under ₱30,000", min: 0, max: 3_000_000 },
  { id: "30k-60k", label: "₱30,000 – ₱60,000", min: 3_000_000, max: 6_000_000 },
  { id: "60k-100k", label: "₱60,000 – ₱100,000", min: 6_000_000, max: 10_000_000 },
  { id: "over-100k", label: "₱100,000+", min: 10_000_000, max: undefined },
] as const;

export function ShopCatalogView({
  products,
  categories,
  collections,
  initialCategory = "all",
  initialCollection = "all",
  initialQuery = "",
  initialBestsellersOnly = false,
  pageSize = 12,
  lockCategory = false,
  lockCollection = false,
}: ShopCatalogViewProps) {
  const facets = useMemo(() => extractCatalogFacets(products), [products]);

  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [collection, setCollection] = useState(initialCollection);
  const [material, setMaterial] = useState("all");
  const [color, setColor] = useState("all");
  const [size, setSize] = useState("all");
  const [priceRangeId, setPriceRangeId] = useState<string>("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [vtoOnly, setVtoOnly] = useState(false);
  const [bestsellersOnly, setBestsellersOnly] = useState(initialBestsellersOnly);
  const [sort, setSort] = useState<CatalogSortOption>("best-selling");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);

  const selectedPriceRange =
    PRICE_RANGES.find((r) => r.id === priceRangeId) ?? PRICE_RANGES[0];

  const filtered = useMemo(
    () =>
      filterAndSortCatalogProducts(products, {
        query,
        category,
        collection,
        material,
        color,
        size,
        minPriceCentavos: selectedPriceRange.min,
        maxPriceCentavos: selectedPriceRange.max,
        inStockOnly,
        vtoOnly,
        bestsellersOnly,
        sort,
      }),
    [
      products,
      query,
      category,
      collection,
      material,
      color,
      size,
      selectedPriceRange,
      inStockOnly,
      vtoOnly,
      bestsellersOnly,
      sort,
    ]
  );

  // Sync non-reloading query URL on /shop
  useEffect(() => {
    if (lockCategory || lockCollection) return;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (category !== "all") params.set("category", category);
    if (collection !== "all") params.set("collection", collection);
    if (sort !== "best-selling") params.set("sort", sort);
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }, [query, category, collection, sort, lockCategory, lockCollection]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  function resetFilters() {
    setQuery("");
    if (!lockCategory) setCategory("all");
    if (!lockCollection) setCollection("all");
    setMaterial("all");
    setColor("all");
    setSize("all");
    setPriceRangeId("all");
    setInStockOnly(false);
    setVtoOnly(false);
    setBestsellersOnly(initialBestsellersOnly);
    setSort("best-selling");
    setPage(1);
  }

  return (
    <div className="space-y-8">
      {/* Top Search & Sort Toolbar */}
      <div className="flex flex-col gap-4 rounded-md border border-sand bg-alabaster p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-lg">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-taupe"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search by piece, gemstone, 18K gold, platinum..."
            className="h-12 border-sand bg-ivory pl-11 text-[19px] text-obsidian md:text-[19px] focus-visible:ring-gold"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="h-11 border-sand bg-ivory px-4 text-[18px] text-obsidian lg:hidden"
          >
            <SlidersHorizontal className="mr-2 size-4" aria-hidden="true" />
            Filters
          </Button>

          <Button
            asChild
            variant="outline"
            className="h-11 border-gold/60 bg-champagne/40 px-4 text-[18px] text-obsidian hover:bg-champagne"
          >
            <Link href="/viewer">
              <Columns2 className="mr-2 size-4 text-gold-deep" aria-hidden="true" />
              Split-Screen Mode
            </Link>
          </Button>

          <div className="flex items-center gap-2.5">
            <label
              htmlFor="shop-sort"
              className="text-[16.5px] font-medium tracking-[0.14em] text-taupe uppercase"
            >
              Sort
            </label>
            <select
              id="shop-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as CatalogSortOption);
                setPage(1);
              }}
              className="h-11 rounded-md border border-sand bg-ivory px-4 text-[18px] font-medium text-obsidian focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <option value="best-selling">Best Selling</option>
              <option value="newest">Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="most-popular">Most Popular</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Filter Sidebar + Product Grid */}
      <div className="grid gap-6 lg:grid-cols-[276px_minmax(0,1fr)] xl:grid-cols-[296px_minmax(0,1fr)] xl:gap-8">
        <aside
          aria-label="Product filters"
          className={`${
            mobileFiltersOpen ? "block" : "hidden"
          } space-y-5 rounded-md border border-sand bg-alabaster p-6 lg:block lg:self-start`}
        >
          <div className="flex items-center justify-between border-b border-sand pb-3.5">
            <p className="text-[17px] font-semibold tracking-[0.16em] text-obsidian uppercase">
              Refine Selection
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-[17px] font-medium text-taupe hover:text-obsidian"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>

          {!lockCategory ? (
            <div className="space-y-2">
              <Label htmlFor="filter-category" className="text-sm font-medium text-obsidian">
                Category
              </Label>
              <select
                id="filter-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {!lockCollection ? (
            <div className="space-y-2">
              <Label htmlFor="filter-collection" className="text-sm font-medium text-obsidian">
                Collection
              </Label>
              <select
                id="filter-collection"
                value={collection}
                onChange={(e) => {
                  setCollection(e.target.value);
                  setPage(1);
                }}
                className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian"
              >
                <option value="all">All Collections</option>
                {collections.map((col) => (
                  <option key={col.slug} value={col.slug}>
                    {col.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="filter-price" className="text-sm font-medium text-obsidian">
              Price Range (PHP)
            </Label>
            <select
              id="filter-price"
              value={priceRangeId}
              onChange={(e) => {
                setPriceRangeId(e.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian"
            >
              {PRICE_RANGES.map((range) => (
                <option key={range.id} value={range.id}>
                  {range.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="filter-material" className="text-sm font-medium text-obsidian">
              Material
            </Label>
            <select
              id="filter-material"
              value={material}
              onChange={(e) => {
                setMaterial(e.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian"
            >
              <option value="all">All Precious Metals</option>
              {facets.materials.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="filter-color" className="text-sm font-medium text-obsidian">
              Color / Finish
            </Label>
            <select
              id="filter-color"
              value={color}
              onChange={(e) => {
                setColor(e.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian"
            >
              <option value="all">All Finishes</option>
              {facets.colors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="filter-size" className="text-sm font-medium text-obsidian">
              Size / Length
            </Label>
            <select
              id="filter-size"
              value={size}
              onChange={(e) => {
                setSize(e.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian"
            >
              <option value="all">All Sizes</option>
              {facets.sizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3.5 border-t border-sand pt-4">
            <label className="flex cursor-pointer items-center gap-3 text-sm text-obsidian">
              <Checkbox
                checked={inStockOnly}
                onCheckedChange={(checked) => {
                  setInStockOnly(Boolean(checked));
                  setPage(1);
                }}
              />
              In Stock Only
            </label>
            <label className="flex cursor-pointer items-center gap-3 text-sm text-obsidian">
              <Checkbox
                checked={vtoOnly}
                onCheckedChange={(checked) => {
                  setVtoOnly(Boolean(checked));
                  setPage(1);
                }}
              />
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-gold-deep" aria-hidden="true" />
                Virtual Try-On Available
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-3 text-sm text-obsidian">
              <Checkbox
                checked={bestsellersOnly}
                onCheckedChange={(checked) => {
                  setBestsellersOnly(Boolean(checked));
                  setPage(1);
                }}
              />
              Best Sellers Only
            </label>
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          <div className="flex items-center justify-between text-[18px] text-taupe">
            <p>
              Showing <span className="font-medium text-obsidian">{paginated.length}</span> of{" "}
              <span className="font-medium text-obsidian">{filtered.length}</span> fine pieces
            </p>
            {selectedPriceRange.max ? (
              <p className="price-php">
                Up to {formatPhpFromCentavos(selectedPriceRange.max, { trimZeroCentavos: true })}
              </p>
            ) : null}
          </div>

          {paginated.length === 0 ? (
            <div className="rounded-md border border-sand bg-alabaster px-6 py-16 text-center">
              <p className="font-serif text-[36px] font-medium text-obsidian">
                No pieces match your current selection
              </p>
              <p className="mt-2 text-[19px] text-taupe">
                Adjust or clear your filters to explore our full Manila atelier collection.
              </p>
              <Button
                type="button"
                onClick={resetFilters}
                className="mt-6 bg-obsidian text-ivory hover:bg-obsidian/90"
              >
                Reset All Filters
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 lg:gap-7 min-[1440px]:grid-cols-4">
              {paginated.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {totalPages > 1 ? (
            <nav
              aria-label="Catalog pagination"
              className="flex items-center justify-center gap-2 pt-4"
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="border-sand bg-alabaster"
              >
                Previous
              </Button>
              <span className="px-3 text-xs text-taupe price-php">
                Page {safePage} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="border-sand bg-alabaster"
              >
                Next
              </Button>
            </nav>
          ) : null}
        </div>
      </div>
    </div>
  );
}
