import Link from "next/link";
import { Camera, Gem, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Separator } from "@/components/ui/separator";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-sand bg-champagne/70 text-obsidian">
      <Container className="py-12 sm:py-16 lg:py-20">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr] lg:gap-12 xl:gap-16">
          <div className="space-y-4 sm:space-y-5">
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full border border-gold/60 bg-ivory text-gold-deep sm:size-11">
                <Gem className="size-5" aria-hidden="true" />
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-serif text-2xl font-medium tracking-[0.14em] text-obsidian sm:text-3xl">
                  KASÉRA
                </span>
                <span className="mt-0.5 text-[10px] tracking-[0.22em] text-taupe uppercase sm:text-[11px]">
                  Fine Jewelry
                </span>
              </span>
            </Link>
            <p className="max-w-md text-sm leading-relaxed text-taupe sm:text-base">
              Fine jewelry inspired by founders Kamil and Sarah—handcrafted in
              18K recycled gold, GIA-certified diamonds, and luminous Philippine
              Golden South Sea pearls.
            </p>
            <div className="space-y-2 text-sm text-taupe">
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold-deep" aria-hidden="true" />
                <span>Greenbelt 5, Ayala Center, Makati City</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="size-4 shrink-0 text-gold-deep" aria-hidden="true" />
                <span>+63 2 8888 0194</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="size-4 shrink-0 text-gold-deep" aria-hidden="true" />
                <span className="break-all">concierge@kasera.ph</span>
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            <p className="text-xs font-semibold tracking-[0.18em] text-obsidian uppercase">
              Shop &amp; Experiences
            </p>
            <ul className="space-y-2 text-sm text-taupe sm:text-base">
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

          <div className="space-y-3.5">
            <p className="text-xs font-semibold tracking-[0.18em] text-obsidian uppercase">
              Maison KASÉRA &amp; Client Care
            </p>
            <ul className="space-y-2 text-sm text-taupe sm:text-base">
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

          <div className="space-y-3.5">
            <p className="text-xs font-semibold tracking-[0.18em] text-obsidian uppercase">
              Legal, Privacy &amp; Social
            </p>
            <ul className="space-y-2 text-sm text-taupe sm:text-base">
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
                  KASÉRA Admin Portal
                </Link>
              </li>
            </ul>

            <div className="flex items-center gap-3 pt-2">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="flex size-10 items-center justify-center rounded-full border border-sand bg-ivory text-obsidian transition-colors hover:border-gold hover:text-gold-deep"
              >
                <Camera className="size-4.5" aria-hidden="true" />
              </a>
              <Link
                href="/contact"
                aria-label="Email Concierge"
                className="flex size-10 items-center justify-center rounded-full border border-sand bg-ivory text-obsidian transition-colors hover:border-gold hover:text-gold-deep"
              >
                <Mail className="size-4.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <Separator className="my-8 bg-sand sm:my-10" />

        <div className="flex flex-col items-start justify-between gap-3 text-xs text-taupe sm:flex-row sm:items-center sm:text-sm">
          <p>© {year} KASÉRA — Fine Jewelry. All rights reserved.</p>
          <p className="inline-flex items-start gap-2 sm:items-center">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold-deep sm:mt-0" aria-hidden="true" />
            <span>
              PayMongo Secured Checkout (PHP ₱) · Zero Card Storage · Insured Nationwide Delivery
            </span>
          </p>
        </div>
      </Container>
    </footer>
  );
}
