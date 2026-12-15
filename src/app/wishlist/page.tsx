import { Container } from "@/components/layout/Container";
import { WishlistView } from "@/components/product/WishlistView";
import { getCatalogProducts } from "@/features/catalog/queries";

export const metadata = {
  title: "Wishlist",
  description: "Your saved fine jewelry pieces at Aurelia Atelier.",
};

export default async function WishlistPage() {
  const { products } = await getCatalogProducts();

  return (
    <div className="bg-ivory py-12 sm:py-16">
      <Container>
        <div className="mb-8 max-w-3xl sm:mb-10">
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Saved Curations
          </p>
          <h1 className="mt-2 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            Wishlist
          </h1>
        </div>

        <WishlistView products={products} />
      </Container>
    </div>
  );
}
