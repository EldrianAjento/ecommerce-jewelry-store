import { Container } from "@/components/layout/Container";

export const metadata = {
  title: "Returns & Refunds",
  description:
    "14-day return, exchange, and complimentary resizing policy for KASÉRA — Fine Jewelry.",
};

export default function ReturnsPage() {
  return (
    <div className="atelier-section bg-ivory">
      <Container className="space-y-6 sm:space-y-8">
        <div>
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Client Assurance
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            Returns, Exchanges &amp; Resizing
          </h1>
        </div>

        <div className="space-y-6 rounded-md border border-sand bg-alabaster p-5 text-sm leading-relaxed text-taupe sm:p-8 sm:text-base">
          <section className="space-y-2">
            <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
              14-Day Inspection &amp; Return Window
            </h2>
            <p>
              Unworn fine jewelry in original condition with intact security
              tags, GIA certificates, and presentation box may be returned or
              exchanged within 14 calendar days of verified delivery.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
              Complimentary Ring Resizing
            </h2>
            <p>
              Solitaire and plain gold rings receive one complimentary resizing
              within 60 days of delivery through our KASÉRA concierge.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
              Refund Processing (PayMongo)
            </h2>
            <p>
              Approved refunds are issued strictly back to your original
              PayMongo payment method within 5–10 business days after KASÉRA
              gemologist inspection.
            </p>
          </section>
        </div>
      </Container>
    </div>
  );
}
