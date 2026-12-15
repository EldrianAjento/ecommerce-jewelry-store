import Link from "next/link";
import { Camera, Gem, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Separator } from "@/components/ui/separator";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-sand bg-champagne/70 text-obsidian">
      <Container className="py-16 lg:py-20">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr] lg:gap-12 xl:gap-16">
          <div className="space-y-5">
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-full border border-gold/60 bg-ivory text-gold-deep">
                <Gem className="size-5" aria-hidden="true" />
              </span>
              <span className="font-serif text-[40px] font-medium tracking-[0.14em] text-obsidian">
                AURELIA
              </span>
            </Link>
            <p className="max-w-md text-[19px] leading-relaxed text-taupe">
              Quiet-luxury fine jewelry handcrafted in 18K recycled gold,
              GIA-certified diamonds, and luminous Philippine Golden South Sea
              pearls.
            </p>
            <div className="space-y-2.5 text-[18px] text-taupe">
              <p className="flex items-center gap-2.5">
                <MapPin className="size-4.5 shrink-0 text-gold-deep" aria-hidden="true" />
                Greenbelt 5, Ayala Center, Makati City
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="size-4.5 shrink-0 text-gold-deep" aria-hidden="true" />
                +63 2 8888 0194
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="size-4.5 shrink-0 text-gold-deep" aria-hidden="true" />
                concierge@aurelia-atelier.ph
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-[17px] font-semibold tracking-[0.18em] text-obsidian uppercase">
              Shop &amp; Experiences
            </p>
            <ul className="space-y-2.5 text-[19px] text-taupe">
              <li>
                <Link href="/shop" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Shop All Jewelry
                </Link>
              </li>
              <li>
                <Link href="/viewer" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Split-Screen Product Viewer
                </Link>
              </li>
              <li>
                <Link href="/try-on" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Virtual Try-On Studio
                </Link>
              </li>
              <li>
                <Link href="/best-sellers" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Best Sellers
                </Link>
              </li>
              <li>
                <Link href="/collections" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Featured Collections
                </Link>
              </li>
              <li>
                <Link href="/categories" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Shop by Category
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <p className="text-[17px] font-semibold tracking-[0.18em] text-obsidian uppercase">
              Maison &amp; Client Care
            </p>
            <ul className="space-y-2.5 text-[19px] text-taupe">
              <li>
                <Link href="/about" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/contact" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Contact Concierge
                </Link>
              </li>
              <li>
                <Link href="/shipping" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Shipping Information
                </Link>
              </li>
              <li>
                <Link href="/returns" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Returns &amp; Refunds
                </Link>
              </li>
              <li>
                <Link href="/orders/track" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Track Your Order
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            <p className="text-[17px] font-semibold tracking-[0.18em] text-obsidian uppercase">
              Legal, Privacy &amp; Social
            </p>
            <ul className="space-y-2.5 text-[19px] text-taupe">
              <li>
                <Link href="/privacy" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Privacy Policy (RA 10173)
                </Link>
              </li>
              <li>
                <Link href="/terms" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/account" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Customer Account
                </Link>
              </li>
              <li>
                <Link href="/admin" className="inline-block py-0.5 transition-colors hover:text-obsidian">
                  Atelier Admin Portal
                </Link>
              </li>
            </ul>

            <div className="flex items-center gap-3 pt-2">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="flex size-11 items-center justify-center rounded-full border border-sand bg-ivory text-obsidian transition-colors hover:border-gold hover:text-gold-deep"
              >
                <Camera className="size-5" aria-hidden="true" />
              </a>
              <Link
                href="/contact"
                aria-label="Email Concierge"
                className="flex size-11 items-center justify-center rounded-full border border-sand bg-ivory text-obsidian transition-colors hover:border-gold hover:text-gold-deep"
              >
                <Mail className="size-5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <Separator className="my-12 bg-sand" />

        <div className="flex flex-col items-start justify-between gap-4 text-[18px] text-taupe sm:flex-row sm:items-center">
          <p>© {year} Aurelia Atelier Philippines. All rights reserved.</p>
          <p className="inline-flex items-center gap-2">
            <ShieldCheck className="size-5 shrink-0 text-gold-deep" aria-hidden="true" />
            <span>
              PayMongo Secured Checkout (PHP ₱) · Zero Card Storage · Insured Nationwide Delivery
            </span>
          </p>
        </div>
      </Container>
    </footer>
  );
}
