import { Container } from "@/components/layout/Container";
import { OrderTrackForm } from "@/components/orders/OrderTrackForm";

export const metadata = {
  title: "Track Order",
  description:
    "Check real-time fulfillment and insured courier tracking for your KASÉRA — Fine Jewelry order.",
};

export default function OrderTrackPage() {
  return (
    <div className="atelier-section bg-ivory">
      <Container className="max-w-2xl space-y-6">
        <div>
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Order Concierge
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            Track Your Order
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-taupe sm:text-base">
            Enter your order reference number (e.g. `AUR-20261215-...`) and the
            email address used at checkout.
          </p>
        </div>

        <OrderTrackForm />
      </Container>
    </div>
  );
}
