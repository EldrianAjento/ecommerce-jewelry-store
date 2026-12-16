import { Mail, MapPin, Phone, Clock } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { ContactForm } from "@/components/info/ContactForm";
import { KASERA_CONTACT } from "@/lib/contact";

export const metadata = {
  title: "Contact Concierge",
  description:
    "Connect with our KASÉRA — Fine Jewelry concierge for bespoke sizing, bridal appointments, or order support.",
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

            <div className="space-y-4 rounded-md border border-sand bg-alabaster p-5 text-sm text-taupe sm:p-6 sm:text-base">
              <div className="flex items-start gap-3">
                <MapPin className="mt-1 size-4 shrink-0 text-gold-deep" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold tracking-[0.14em] text-obsidian uppercase">
                    Business Address
                  </p>
                  <p className="mt-0.5 leading-relaxed text-taupe">
                    {KASERA_CONTACT.address}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="mt-1 size-4 shrink-0 text-gold-deep" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold tracking-[0.14em] text-obsidian uppercase">
                    Phone Number
                  </p>
                  <a
                    href={KASERA_CONTACT.phoneHref}
                    className="mt-0.5 inline-block text-taupe transition-colors hover:text-obsidian"
                  >
                    {KASERA_CONTACT.phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="mt-1 size-4 shrink-0 text-gold-deep" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-[0.14em] text-obsidian uppercase">
                    Email Address
                  </p>
                  <a
                    href={KASERA_CONTACT.emailHref}
                    className="mt-0.5 inline-block break-all text-taupe transition-colors hover:text-obsidian"
                  >
                    {KASERA_CONTACT.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-sand/70 pt-4">
                <Clock className="mt-1 size-4 shrink-0 text-gold-deep" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold tracking-[0.14em] text-obsidian uppercase">
                    Business Hours
                  </p>
                  <p className="text-taupe">
                    <span className="font-medium text-obsidian">
                      {KASERA_CONTACT.businessHours.weekdays.days}:
                    </span>{" "}
                    {KASERA_CONTACT.businessHours.weekdays.hours}
                  </p>
                  <p className="text-taupe">
                    <span className="font-medium text-obsidian">
                      {KASERA_CONTACT.businessHours.weekend.days}:
                    </span>{" "}
                    {KASERA_CONTACT.businessHours.weekend.hours}
                  </p>
                  <p className="pt-0.5 text-xs text-taupe/90">
                    {KASERA_CONTACT.businessHours.timeZoneDisplay}
                  </p>
                </div>
              </div>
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
