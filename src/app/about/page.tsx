import Image from "next/image";
import Link from "next/link";
import { Award, Gem, ShieldCheck } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";
import { KASERA_CONTACT } from "@/lib/contact";

export const metadata = {
  title: "About KASÉRA",
  description:
    "The story of KASÉRA — Fine Jewelry, inspired by founders Kamil and Sarah, and our heritage craftsmanship in the Philippines.",
};

export default function AboutPage() {
  return (
    <div className="atelier-section bg-ivory">
      <Container className="space-y-8 sm:space-y-12">
        <div className="max-w-3xl">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Maison KASÉRA · Fine Jewelry
          </p>
          <h1 className="mt-2 font-display text-fluid-h1 font-medium text-obsidian">
            Quiet Luxury Inspired by Kamil &amp; Sarah
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-taupe sm:text-base">
            Named in tribute to its owners, Kamil and Sarah, KASÉRA — Fine
            Jewelry brings together generational Filipino goldsmiths,
            GIA-certified natural diamonds, and sustainably cultivated Palawan
            Golden South Sea pearls into enduring modern heirlooms.
          </p>
        </div>

        <div className="relative aspect-[16/9] overflow-hidden rounded-md border border-sand">
          <Image
            src="/images/craftsmanship-story.jpg"
            alt="KASÉRA Fine Jewelry master goldsmith workbench"
            fill
            sizes="100vw"
            className="object-cover"
          />
        </div>

        <div className="grid gap-4 sm:gap-6 md:grid-cols-3">
          <div className="rounded-md border border-sand bg-alabaster p-5 sm:p-6">
            <Gem className="size-5 text-gold-deep" aria-hidden="true" />
            <h2 className="mt-3 font-serif text-xl font-medium text-obsidian">
              Traceable Precious Metals
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-taupe">
              100% solid 18K recycled gold and 950 platinum hallmarked for
              purity—never thin flash plating on fine heirloom pieces.
            </p>
          </div>
          <div className="rounded-md border border-sand bg-alabaster p-5 sm:p-6">
            <Award className="size-5 text-gold-deep" aria-hidden="true" />
            <h2 className="mt-3 font-serif text-xl font-medium text-obsidian">
              Palawan Pearl Stewardship
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-taupe">
              We partner directly with responsible pearl farms in Palawan,
              selecting individual pearls for satin warmth and natural nacre
              depth.
            </p>
          </div>
          <div className="rounded-md border border-sand bg-alabaster p-5 sm:p-6">
            <ShieldCheck className="size-5 text-gold-deep" aria-hidden="true" />
            <h2 className="mt-3 font-serif text-xl font-medium text-obsidian">
              Lifetime KASÉRA Care
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-taupe">
              Every piece includes complimentary annual ultrasonic cleaning and
              prong inspection at our KASÉRA salon in {KASERA_CONTACT.address}.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button asChild className="w-full bg-obsidian text-ivory hover:bg-obsidian/90 sm:w-auto">
            <Link href="/shop">Explore the Collection</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="w-full border-gold/70 bg-alabaster text-obsidian hover:bg-champagne sm:w-auto"
          >
            <Link href="/try-on">Visit Virtual Try-On Studio</Link>
          </Button>
        </div>
      </Container>
    </div>
  );
}
