import { Container } from "@/components/layout/Container";

export const metadata = {
  title: "Returns & Refunds",
  description: "14-day return, exchange, and complimentary resizing policy for Aurelia Atelier.",
};

export default function ReturnsPage() {
  return (
    <div className="atelier-section bg-ivory">
      <Container className="space-y-8">
        <div>
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Client Assurance
          </p>
          <h1 className="mt-2 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            Returns, Exchanges &amp; Resizing
          </h1>
        </div>

        <div className="space-y-6 rounded-md border border-sand bg-alabaster p-6 text-[19px] leading-relaxed text-taupe sm:p-8 sm:text-[20px]">
          <section className="space-y-2">
            <h2 className="font-serif text-[32px] font-medium text-obsidian">
              14-Day Inspection &amp; Return Window
            </h2>
            <p>
              Unworn fine jewelry in original condition with intact security
              tags, GIA certificates, and presentation box may be returned or
              exchanged within 14 calendar days of verified delivery.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-serif text-[32px] font-medium text-obsidian">
              Complimentary Ring Resizing
            </h2>
            <p>
              Solitaire and plain gold rings receive one complimentary resizing
              within 60 days of delivery at our Makati atelier.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-serif text-[32px] font-medium text-obsidian">
              Refund Processing (PayMongo)
            </h2>
            <p>
              Approved refunds are issued strictly back to your original
              PayMongo payment method within 5–10 business days after atelier
              gemologist inspection.
            </p>
          </section>
        </div>
      </Container>
    </div>
  );
}
