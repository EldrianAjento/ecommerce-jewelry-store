import { ShopCatalogView } from "@/components/catalog/ShopCatalogView";
import { Container } from "@/components/layout/Container";
import {
  getCatalogProducts,
  getCategories,
  getCollections,
} from "@/features/catalog/queries";

export const metadata = {
  title: "Shop Fine Jewelry",
  description:
    "Explore handcrafted 18K gold, platinum, diamond, and South Sea pearl rings, necklaces, earrings, bracelets, pendants, and watches.",
};

interface ShopPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    collection?: string;
  }>;
}

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const params = await searchParams;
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
            Atelier Catalog
          </p>
          <h1 className="mt-2 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            Shop Fine Jewelry
          </h1>
          <p className="mt-3 text-[19px] leading-relaxed text-taupe sm:text-[20px]">
            Filter by category, precious metal, finish, size, or Philippine Peso
            budget—every price shown is VAT-inclusive.
          </p>
        </div>

        <ShopCatalogView
          products={products}
          categories={categories}
          collections={collections}
          initialQuery={params.q ?? ""}
          initialCategory={params.category ?? "all"}
          initialCollection={params.collection ?? "all"}
        />
      </Container>
    </div>
  );
}
