import Image from "next/image";
import Link from "next/link";
import { Award, Gem, ShieldCheck } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "About Us",
  description: "The story, ethics, and Manila craftsmanship behind Aurelia Atelier.",
};

export default function AboutPage() {
  return (
    <div className="atelier-section bg-ivory">
      <Container className="space-y-12">
        <div className="max-w-3xl">
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Maison Aurelia
          </p>
          <h1 className="mt-3 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            Quiet Luxury Crafted in the Philippines
          </h1>
          <p className="mt-4 text-[19px] leading-relaxed text-taupe sm:text-[20px]">
            Founded in Makati City, Aurelia Atelier brings together generational
            Filipino goldsmiths, GIA-certified natural diamonds, and sustainably
            cultivated Palawan Golden South Sea pearls.
          </p>
        </div>

        <div className="relative aspect-[16/9] overflow-hidden rounded-md border border-sand">
          <Image
            src="/images/craftsmanship-story.jpg"
            alt="Aurelia Atelier jeweler workbench"
            fill
            sizes="100vw"
            className="object-cover"
          />
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-md border border-sand bg-alabaster p-6">
            <Gem className="size-5 text-gold-deep" aria-hidden="true" />
            <h2 className="mt-3 font-serif text-xl font-medium text-obsidian">
              Traceable Precious Metals
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-taupe">
              100% solid 18K recycled gold and 950 platinum hallmarked for
              purity—never thin flash plating on fine heirloom pieces.
            </p>
          </div>
          <div className="rounded-md border border-sand bg-alabaster p-6">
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
          <div className="rounded-md border border-sand bg-alabaster p-6">
            <ShieldCheck className="size-5 text-gold-deep" aria-hidden="true" />
            <h2 className="mt-3 font-serif text-xl font-medium text-obsidian">
              Lifetime Atelier Care
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-taupe">
              Every piece includes complimentary annual ultrasonic cleaning and
              prong inspection at our Greenbelt 5 salon.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button asChild className="bg-obsidian text-ivory hover:bg-obsidian/90">
            <Link href="/shop">Explore the Collection</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-gold/70 bg-alabaster text-obsidian hover:bg-champagne"
          >
            <Link href="/try-on">Visit Virtual Try-On Studio</Link>
          </Button>
        </div>
      </Container>
    </div>
  );
}
