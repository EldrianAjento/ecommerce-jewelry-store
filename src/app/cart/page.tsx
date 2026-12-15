import { CartPageView } from "@/components/cart/CartPageView";
import { Container } from "@/components/layout/Container";
import { getShippingZones } from "@/features/catalog/queries";

export const metadata = {
  title: "Shopping Bag",
  description: "Review your selected fine jewelry pieces, apply a privilege code, and estimate insured Philippine shipping.",
};

export default async function CartPage() {
  const shippingZones = await getShippingZones();

  return (
    <div className="bg-ivory py-12 sm:py-16">
      <Container>
        <div className="mb-8 sm:mb-10">
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Your Selection
          </p>
          <h1 className="mt-2 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            Shopping Bag
          </h1>
        </div>

        <CartPageView shippingZones={shippingZones} />
      </Container>
    </div>
  );
}
