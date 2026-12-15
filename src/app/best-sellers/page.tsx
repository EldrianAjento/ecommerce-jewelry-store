import { ShopCatalogView } from "@/components/catalog/ShopCatalogView";
import { Container } from "@/components/layout/Container";
import {
  getCatalogProducts,
  getCategories,
  getCollections,
} from "@/features/catalog/queries";

export const metadata = {
  title: "Best Sellers",
  description: "Our most beloved rings, necklaces, earrings, and bracelets chosen by clients across the Philippines.",
};

export default async function BestSellersPage() {
  const [{ products }, categories, collections] = await Promise.all([
    getCatalogProducts(),
    getCategories(),
    getCollections(),
  ]);

  return (
    <div className="bg-ivory py-12 sm:py-16">
      <Container>
        <div className="mb-8 max-w-3xl sm:mb-10">
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Most Coveted
          </p>
          <h1 className="mt-2 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            Best Sellers
          </h1>
          <p className="mt-3 text-[19px] leading-relaxed text-taupe sm:text-[20px]">
            Timeless atelier icons with the highest verified ratings and repeat demand.
          </p>
        </div>

        <ShopCatalogView
          products={products}
          categories={categories}
          collections={collections}
          initialBestsellersOnly
        />
      </Container>
    </div>
  );
}
