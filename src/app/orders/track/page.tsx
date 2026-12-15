import { Container } from "@/components/layout/Container";
import { OrderTrackForm } from "@/components/orders/OrderTrackForm";

export const metadata = {
  title: "Track Order",
  description: "Check real-time fulfillment and insured courier tracking for your Aurelia Atelier order.",
};

export default function OrderTrackPage() {
  return (
    <div className="atelier-section bg-ivory">
      <Container className="max-w-2xl space-y-7">
        <div>
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Order Concierge
          </p>
          <h1 className="mt-2 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[58px]">
            Track Your Order
          </h1>
          <p className="mt-2.5 text-[19px] leading-relaxed text-taupe">
            Enter your order reference number (e.g. `AUR-20261215-...`) and the
            email address used at checkout.
          </p>
        </div>

        <OrderTrackForm />
      </Container>
    </div>
  );
}
