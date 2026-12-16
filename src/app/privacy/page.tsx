import { Container } from "@/components/layout/Container";
import { KASERA_CONTACT } from "@/lib/contact";

export const metadata = {
  title: "Privacy Policy (RA 10173)",
  description:
    "How KASÉRA — Fine Jewelry protects customer data, payment security, and Virtual Try-On camera privacy.",
};

export default function PrivacyPage() {
  return (
    <div className="atelier-section bg-ivory">
      <Container className="space-y-6 sm:space-y-8">
        <div>
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Data Privacy Act (RA 10173)
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            Privacy Policy
          </h1>
        </div>

        <div className="space-y-6 rounded-md border border-sand bg-alabaster p-5 text-sm leading-relaxed text-taupe sm:p-8 sm:text-base">
          <section className="space-y-2">
            <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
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
            <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
              2. Payment Security (Zero Card Storage)
            </h2>
            <p>
              Payments are handled directly on PayMongo&apos;s PCI-DSS compliant
              hosted checkout pages. KASÉRA — Fine Jewelry never collects, processes,
              or stores payment card numbers, CVVs, or e-wallet PINs.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
              3. Your Data Rights
            </h2>
            <p>
              Under the Philippine Data Privacy Act of 2012 (Republic Act No.
              10173), you may request access, correction, export, or deletion of
              your account and shipping data at any time by contacting{" "}
              <a
                href={KASERA_CONTACT.emailHref}
                className="underline underline-offset-4 transition-colors hover:text-obsidian"
              >
                {KASERA_CONTACT.email}
              </a>
              .
            </p>
          </section>
        </div>
      </Container>
    </div>
  );
}
