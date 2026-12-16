import { CartPageView } from "@/components/cart/CartPageView";
import { Container } from "@/components/layout/Container";
import { getShippingZones } from "@/features/catalog/queries";

export const metadata = {
  title: "Shopping Bag",
  description:
    "Review your selected fine jewelry pieces, apply a privilege code, and estimate insured Philippine shipping.",
};

export default async function CartPage() {
  const shippingZones = await getShippingZones();

  return (
    <div className="bg-ivory py-8 sm:py-12 lg:py-14">
      <Container>
        <div className="mb-6 sm:mb-9">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Your Selection
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            Shopping Bag
          </h1>
        </div>

        <CartPageView shippingZones={shippingZones} />
      </Container>
    </div>
  );
}
