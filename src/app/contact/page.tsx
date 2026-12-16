import { Mail, MapPin, Phone, Clock } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { ContactForm } from "@/components/info/ContactForm";

export const metadata = {
  title: "Contact Concierge",
  description:
    "Connect with our Makati jewelry concierge for bespoke sizing, bridal appointments, or order support.",
};

export default function ContactPage() {
  return (
    <div className="atelier-section bg-ivory">
      <Container>
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-5 lg:col-span-5">
            <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
              Client Concierge
            </p>
            <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
              How May We Assist You?
            </h1>
            <p className="text-sm leading-relaxed text-taupe sm:text-base">
              Whether you need ring sizing guidance, private bridal previews,
              high-value PayMongo/bank settlement support, or order care, our
              specialists respond within one business day.
            </p>

            <div className="space-y-3.5 rounded-md border border-sand bg-alabaster p-5 text-sm text-taupe sm:p-6 sm:text-base">
              <p className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold-deep" aria-hidden="true" />
                <span>Greenbelt 5, Legazpi St., Ayala Center, Makati City 1228, Philippines</span>
              </p>
              <p className="flex items-center gap-3">
                <Phone className="size-4 shrink-0 text-gold-deep" aria-hidden="true" />
                <span>+63 2 8888 0194</span>
              </p>
              <p className="flex items-center gap-3">
                <Mail className="size-4 shrink-0 text-gold-deep" aria-hidden="true" />
                <span className="break-all">concierge@aurelia-atelier.ph</span>
              </p>
              <p className="flex items-start gap-3">
                <Clock className="mt-0.5 size-4 shrink-0 text-gold-deep" aria-hidden="true" />
                <span>Monday – Sunday, 10:00 AM – 8:00 PM (Asia/Manila)</span>
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <ContactForm />
          </div>
        </div>
      </Container>
    </div>
  );
}
