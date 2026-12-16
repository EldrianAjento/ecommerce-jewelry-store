import { z } from "zod";
import { ShopCatalogView } from "@/components/catalog/ShopCatalogView";
import { Container } from "@/components/layout/Container";
import {
  getCatalogProducts,
  getCategories,
  getCollections,
} from "@/features/catalog/queries";
import type { CatalogSortOption } from "@/types/catalog";

export const metadata = {
  title: "Shop Fine Jewelry",
  description:
    "Explore handcrafted 18K gold, platinum, diamond, and South Sea pearl rings, necklaces, earrings, bracelets, pendants, and watches.",
};

const firstString = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "");

const shopSearchParamsSchema = z.object({
  q: firstString,
  category: firstString,
  collection: firstString,
  sort: firstString,
});

const VALID_SORTS: readonly CatalogSortOption[] = [
  "best-selling",
  "newest",
  "price-asc",
  "price-desc",
  "most-popular",
];

interface ShopPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const rawParams = await searchParams;
  const parsed = shopSearchParamsSchema.safeParse(rawParams);
  const [{ products }, categories, collections] = await Promise.all([
    getCatalogProducts(),
    getCategories(),
    getCollections(),
  ]);

  const rawQuery = parsed.success ? parsed.data.q.slice(0, 120) : "";
  const rawCategory = parsed.success ? parsed.data.category : "";
  const rawCollection = parsed.success ? parsed.data.collection : "";
  const rawSort = parsed.success ? parsed.data.sort : "";

  const initialCategory = categories.some((c) => c.slug === rawCategory)
    ? rawCategory
    : "all";
  const initialCollection = collections.some((c) => c.slug === rawCollection)
    ? rawCollection
    : "all";
  const initialSort: CatalogSortOption = VALID_SORTS.includes(
    rawSort as CatalogSortOption
  )
    ? (rawSort as CatalogSortOption)
    : "best-selling";

  return (
    <div className="bg-ivory py-8 sm:py-12 lg:py-14">
      <Container>
        <div className="mb-6 max-w-3xl sm:mb-9">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            KASÉRA Catalog
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            Shop Fine Jewelry
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-taupe sm:text-base">
            Filter by category, precious metal, finish, size, or Philippine Peso
            budget—every price shown is VAT-inclusive.
          </p>
        </div>

        <ShopCatalogView
          key={`${rawQuery}|${initialCategory}|${initialCollection}|${initialSort}`}
          products={products}
          categories={categories}
          collections={collections}
          initialQuery={rawQuery}
          initialCategory={initialCategory}
          initialCollection={initialCollection}
          initialSort={initialSort}
        />
      </Container>
    </div>
  );
}
