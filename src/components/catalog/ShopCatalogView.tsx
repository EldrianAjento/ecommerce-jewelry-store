"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Columns2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  extractCatalogFacets,
  filterAndSortCatalogProducts,
} from "@/features/catalog/filter";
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
  initialSort?: CatalogSortOption;
  initialBestsellersOnly?: boolean;
  pageSize?: number;
  lockCategory?: boolean;
  lockCollection?: boolean;
  syncUrl?: boolean;
}

const PRICE_RANGES = [
  { id: "all", label: "All Prices (PHP)", min: undefined, max: undefined },
  { id: "under-30k", label: "Under ₱30,000", min: 0, max: 2_999_999 },
  { id: "30k-60k", label: "₱30,000 – ₱60,000", min: 3_000_000, max: 5_999_999 },
  { id: "60k-100k", label: "₱60,000 – ₱100,000", min: 6_000_000, max: 9_999_999 },
  { id: "over-100k", label: "₱100,000+", min: 10_000_000, max: undefined },
] as const;

export function ShopCatalogView({
  products,
  categories,
  collections,
  initialCategory = "all",
  initialCollection = "all",
  initialQuery = "",
  initialSort = "best-selling",
  initialBestsellersOnly = false,
  pageSize = 12,
  lockCategory = false,
  lockCollection = false,
  syncUrl = true,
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
  const [sort, setSort] = useState<CatalogSortOption>(initialSort);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);

  const selectedPriceRange =
    PRICE_RANGES.find((r) => r.id === priceRangeId) ?? PRICE_RANGES[0];

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (!lockCategory && category !== "all") count += 1;
    if (!lockCollection && collection !== "all") count += 1;
    if (material !== "all") count += 1;
    if (color !== "all") count += 1;
    if (size !== "all") count += 1;
    if (priceRangeId !== "all") count += 1;
    if (inStockOnly) count += 1;
    if (vtoOnly) count += 1;
    if (bestsellersOnly !== initialBestsellersOnly) count += 1;
    return count;
  }, [
    lockCategory,
    category,
    lockCollection,
    collection,
    material,
    color,
    size,
    priceRangeId,
    inStockOnly,
    vtoOnly,
    bestsellersOnly,
    initialBestsellersOnly,
  ]);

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
    if (!syncUrl || lockCategory || lockCollection) return;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (category !== "all") params.set("category", category);
    if (collection !== "all") params.set("collection", collection);
    if (sort !== "best-selling") params.set("sort", sort);
    const qs = params.toString();
    const nextUrl = qs
      ? `${window.location.pathname}?${qs}`
      : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }, [query, category, collection, sort, lockCategory, lockCollection, syncUrl]);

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

  function renderFilterFields(prefix: string) {
    return (
      <div className="space-y-4">
        {!lockCategory ? (
          <div className="space-y-1.5">
            <Label htmlFor={`${prefix}-category`} className="text-sm font-medium text-obsidian">
              Category
            </Label>
            <select
              id={`${prefix}-category`}
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-gold focus-visible:ring-[3px] focus-visible:ring-gold/40"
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
          <div className="space-y-1.5">
            <Label htmlFor={`${prefix}-collection`} className="text-sm font-medium text-obsidian">
              Collection
            </Label>
            <select
              id={`${prefix}-collection`}
              value={collection}
              onChange={(e) => {
                setCollection(e.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-gold focus-visible:ring-[3px] focus-visible:ring-gold/40"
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

        <div className="space-y-1.5">
          <Label htmlFor={`${prefix}-price`} className="text-sm font-medium text-obsidian">
            Price Range (PHP)
          </Label>
          <select
            id={`${prefix}-price`}
            value={priceRangeId}
            onChange={(e) => {
              setPriceRangeId(e.target.value);
              setPage(1);
            }}
            className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-gold focus-visible:ring-[3px] focus-visible:ring-gold/40"
          >
            {PRICE_RANGES.map((range) => (
              <option key={range.id} value={range.id}>
                {range.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${prefix}-material`} className="text-sm font-medium text-obsidian">
            Material
          </Label>
          <select
            id={`${prefix}-material`}
            value={material}
            onChange={(e) => {
              setMaterial(e.target.value);
              setPage(1);
            }}
            className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-gold focus-visible:ring-[3px] focus-visible:ring-gold/40"
          >
            <option value="all">All Precious Metals</option>
            {facets.materials.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${prefix}-color`} className="text-sm font-medium text-obsidian">
            Color / Finish
          </Label>
          <select
            id={`${prefix}-color`}
            value={color}
            onChange={(e) => {
              setColor(e.target.value);
              setPage(1);
            }}
            className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-gold focus-visible:ring-[3px] focus-visible:ring-gold/40"
          >
            <option value="all">All Finishes</option>
            {facets.colors.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${prefix}-size`} className="text-sm font-medium text-obsidian">
            Size / Length
          </Label>
          <select
            id={`${prefix}-size`}
            value={size}
            onChange={(e) => {
              setSize(e.target.value);
              setPage(1);
            }}
            className="h-11 w-full rounded-md border border-sand bg-ivory px-3.5 text-sm text-obsidian shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-gold focus-visible:ring-[3px] focus-visible:ring-gold/40"
          >
            <option value="all">All Sizes</option>
            {facets.sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3 border-t border-sand pt-4">
          <label className="flex min-h-[36px] cursor-pointer items-center gap-3 text-sm text-obsidian">
            <Checkbox
              checked={inStockOnly}
              onCheckedChange={(checked) => {
                setInStockOnly(Boolean(checked));
                setPage(1);
              }}
            />
            In Stock Only
          </label>
          <label className="flex min-h-[36px] cursor-pointer items-center gap-3 text-sm text-obsidian">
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
          <label className="flex min-h-[36px] cursor-pointer items-center gap-3 text-sm text-obsidian">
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
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Top Search & Sort Toolbar */}
      <div className="flex flex-col gap-3 rounded-md border border-sand bg-alabaster p-3.5 sm:p-5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <div className="relative flex-1 lg:max-w-lg">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-taupe"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Search jewelry catalog"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search piece, gemstone, 18K gold, platinum..."
            className="h-11 border-sand bg-ivory pl-10 text-sm text-obsidian sm:h-12 sm:text-base focus-visible:ring-gold"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Mobile & Tablet Filter Drawer */}
          <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="h-10 border-sand bg-ivory px-3.5 text-sm text-obsidian sm:h-11 lg:hidden"
              >
                <SlidersHorizontal className="mr-1.5 size-4" aria-hidden="true" />
                Filters
                {activeFilterCount > 0 ? (
                  <span className="price-php ml-1.5 rounded-full bg-obsidian px-1.5 py-0.5 text-[11px] font-semibold text-ivory">
                    {activeFilterCount}
                  </span>
                ) : null}
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="flex w-[min(88vw,360px)] flex-col border-r border-sand bg-ivory p-0"
            >
              <SheetHeader className="border-b border-sand px-5 py-4 text-left">
                <SheetTitle className="font-serif text-2xl font-medium text-obsidian">
                  Refine Selection
                </SheetTitle>
                <SheetDescription className="text-xs text-taupe">
                  Filter handcrafted fine jewelry in PHP (₱)
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-5 py-4">
                {renderFilterFields("mobile-filter")}
              </div>
              <SheetFooter className="grid grid-cols-2 gap-2.5 border-t border-sand bg-alabaster px-5 py-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetFilters}
                  className="h-10 border-sand bg-ivory text-sm text-obsidian"
                >
                  <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
                  Reset
                </Button>
                <Button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="h-10 bg-obsidian text-sm text-ivory hover:bg-obsidian/90"
                >
                  View ({filtered.length})
                </Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>

          <Button
            asChild
            variant="outline"
            className="hidden h-10 border-gold/60 bg-champagne/40 px-3.5 text-sm text-obsidian hover:bg-champagne sm:inline-flex sm:h-11"
          >
            <Link href="/viewer">
              <Columns2 className="mr-1.5 size-4 text-gold-deep" aria-hidden="true" />
              Split-Screen Mode
            </Link>
          </Button>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-initial">
            <label
              htmlFor="shop-sort"
              className="hidden text-xs font-medium tracking-[0.14em] text-taupe uppercase sm:inline"
            >
              Sort
            </label>
            <select
              id="shop-sort"
              aria-label="Sort products"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as CatalogSortOption);
                setPage(1);
              }}
              className="h-10 max-w-full flex-1 rounded-md border border-sand bg-ivory px-3 text-sm font-medium text-obsidian focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:h-11 sm:flex-initial sm:px-3.5"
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

      {/* Main Filter Sidebar (Desktop) + Product Grid */}
      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)] xl:gap-8">
        <aside
          aria-label="Product filters"
          className="hidden space-y-5 rounded-md border border-sand bg-alabaster p-5 lg:sticky lg:top-28 lg:block lg:max-h-[calc(100vh-8rem)] lg:self-start lg:overflow-y-auto xl:p-6"
        >
          <div className="flex items-center justify-between border-b border-sand pb-3">
            <p className="text-xs font-semibold tracking-[0.16em] text-obsidian uppercase">
              Refine Selection
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-taupe hover:text-obsidian"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>

          {renderFilterFields("desktop-filter")}
        </aside>

        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-taupe sm:text-sm">
            <p>
              Showing{" "}
              <span className="font-medium text-obsidian">{paginated.length}</span>{" "}
              of{" "}
              <span className="font-medium text-obsidian">{filtered.length}</span>{" "}
              fine pieces
            </p>
            {selectedPriceRange.id !== "all" ? (
              <p className="price-php font-medium text-obsidian">
                {selectedPriceRange.label}
              </p>
            ) : null}
          </div>

          {paginated.length === 0 ? (
            <div className="rounded-md border border-sand bg-alabaster px-5 py-14 text-center sm:px-6 sm:py-16">
              <p className="font-serif text-fluid-h2 font-medium text-obsidian">
                No pieces match your current selection
              </p>
              <p className="mt-2 text-sm text-taupe sm:text-base">
                Adjust or clear your filters to explore the full KASÉRA Fine
                Jewelry collection.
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
            <div className="grid grid-cols-2 gap-2.5 min-[375px]:gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 xl:gap-6">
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
              <span className="price-php px-3 text-xs text-taupe sm:text-sm">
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
