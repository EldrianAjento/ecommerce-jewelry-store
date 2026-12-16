import { Container } from "@/components/layout/Container";
import { WishlistView } from "@/components/product/WishlistView";
import { getCatalogProducts } from "@/features/catalog/queries";

export const metadata = {
  title: "Wishlist",
  description: "Your saved fine jewelry pieces at KASÉRA — Fine Jewelry.",
};

export default async function WishlistPage() {
  const { products } = await getCatalogProducts();

  return (
    <div className="bg-ivory py-8 sm:py-12 lg:py-14">
      <Container>
        <div className="mb-6 max-w-3xl sm:mb-9">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Saved Curations
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            Wishlist
          </h1>
        </div>

        <WishlistView products={products} />
      </Container>
    </div>
  );
}
