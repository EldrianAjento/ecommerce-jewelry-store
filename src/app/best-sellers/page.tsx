import { ShopCatalogView } from "@/components/catalog/ShopCatalogView";
import { Container } from "@/components/layout/Container";
import {
  getCatalogProducts,
  getCategories,
  getCollections,
} from "@/features/catalog/queries";

export const metadata = {
  title: "Best Sellers",
  description:
    "Our most beloved rings, necklaces, earrings, and bracelets chosen by clients across the Philippines.",
};

export default async function BestSellersPage() {
  const [{ products }, categories, collections] = await Promise.all([
    getCatalogProducts(),
    getCategories(),
    getCollections(),
  ]);

  return (
    <div className="bg-ivory py-8 sm:py-12 lg:py-14">
      <Container>
        <div className="mb-6 max-w-3xl sm:mb-9">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Most Coveted
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            Best Sellers
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-taupe sm:text-base">
            Timeless KASÉRA icons with the highest verified ratings and repeat
            demand.
          </p>
        </div>

        <ShopCatalogView
          products={products}
          categories={categories}
          collections={collections}
          initialBestsellersOnly
          syncUrl={false}
        />
      </Container>
    </div>
  );
}
