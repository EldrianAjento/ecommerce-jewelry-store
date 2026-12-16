import { Container } from "@/components/layout/Container";

export const metadata = {
  title: "Terms & Conditions",
  description:
    "Terms of sale, PHP pricing, inventory reservation, and warranty policies.",
};

export default function TermsPage() {
  return (
    <div className="atelier-section bg-ivory">
      <Container className="space-y-6 sm:space-y-8">
        <div>
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Legal Notice
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            Terms &amp; Conditions
          </h1>
        </div>

        <div className="space-y-6 rounded-md border border-sand bg-alabaster p-5 text-sm leading-relaxed text-taupe sm:p-8 sm:text-base">
          <section className="space-y-2">
            <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
              1. Pricing &amp; VAT (Philippine Peso)
            </h2>
            <p>
              All prices are listed in Philippine Pesos (PHP ₱) inclusive of 12%
              Philippine Value-Added Tax (VAT). Final order totals are always
              verified server-side against live inventory before PayMongo
              checkout creation.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
              2. Inventory Reservation
            </h2>
            <p>
              When you initiate checkout, fine jewelry inventory is reserved for
              20 minutes while payment completes. Uncompleted sessions
              automatically release inventory back to the atelier.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
              3. Virtual Try-On Disclaimer
            </h2>
            <p>
              The Virtual Try-On Studio provides a landmark-guided visual fit
              preview using studio jewelry overlays and manual scaling tools.
              Exact physical dimensions and carat weights are detailed in each
              product&apos;s specifications table.
            </p>
          </section>
        </div>
      </Container>
    </div>
  );
}
