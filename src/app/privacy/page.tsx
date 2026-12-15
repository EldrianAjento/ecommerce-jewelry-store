import { Container } from "@/components/layout/Container";

export const metadata = {
  title: "Privacy Policy (RA 10173)",
  description: "How Aurelia Atelier protects customer data, payment security, and Virtual Try-On camera privacy.",
};

export default function PrivacyPage() {
  return (
    <div className="atelier-section bg-ivory">
      <Container className="space-y-8">
        <div>
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Data Privacy Act (RA 10173)
          </p>
          <h1 className="mt-2 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            Privacy Policy
          </h1>
        </div>

        <div className="space-y-6 rounded-md border border-sand bg-alabaster p-6 text-[19px] leading-relaxed text-taupe sm:p-8 sm:text-[20px]">
          <section className="space-y-2">
            <h2 className="font-serif text-[32px] font-medium text-obsidian">
              1. Virtual Try-On Camera &amp; Photo Privacy
            </h2>
            <p>
              All customer-uploaded photographs and live WebRTC camera feeds in
              our Virtual Try-On Studio are processed exclusively inside your
              browser&apos;s local memory. Personal photos are never uploaded to
              our servers, EXIF metadata is stripped on canvas redraw, and
              camera streams terminate immediately when you close the studio or
              switch tabs.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-serif text-[32px] font-medium text-obsidian">
              2. Payment Security (Zero Card Storage)
            </h2>
            <p>
              Payments are handled directly on PayMongo&apos;s PCI-DSS compliant
              hosted checkout pages. Aurelia Atelier never collects, processes,
              or stores payment card numbers, CVVs, or e-wallet PINs.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-serif text-[32px] font-medium text-obsidian">
              3. Your Data Rights
            </h2>
            <p>
              Under the Philippine Data Privacy Act of 2012 (Republic Act No.
              10173), you may request access, correction, export, or deletion of
              your account and shipping data at any time by contacting
              concierge@aurelia-atelier.ph.
            </p>
          </section>
        </div>
      </Container>
    </div>
  );
}
