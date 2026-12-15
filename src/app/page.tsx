import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Columns2,
  Gem,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { BestSellersSection } from "@/components/home/BestSellersSection";
import { NewsletterForm } from "@/components/home/NewsletterForm";
import { Container } from "@/components/layout/Container";
import { FadeInSection } from "@/components/layout/FadeInSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getCatalogProducts,
  getCategories,
  getCollections,
  getProductReviews,
} from "@/features/catalog/queries";

export default async function HomePage() {
  const [{ products }, categories, collections, reviews] = await Promise.all([
    getCatalogProducts(),
    getCategories(),
    getCollections(),
    getProductReviews(),
  ]);

  const bestsellers = products.filter((p) => p.isBestseller);

  return (
    <div className="bg-ivory">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-sand/80">
        <div className="relative min-h-[660px] w-full sm:min-h-[760px] lg:min-h-[840px]">
          <Image
            src="/images/hero-campaign.jpg"
            alt="Aurelia Atelier 18K gold South Sea pearl necklace and diamond solitaire ring in warm sunlight"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-ivory/95 via-ivory/82 to-ivory/15 sm:via-ivory/72"
            aria-hidden="true"
          />

          <Container className="relative z-10 flex min-h-[660px] items-center py-16 sm:min-h-[760px] sm:py-20 lg:min-h-[840px]">
            <FadeInSection className="max-w-4xl">
              <p className="text-[16px] font-medium tracking-[0.26em] text-gold-deep uppercase sm:text-[17px]">
                Manila Fine Jewelry Atelier
              </p>
              <h1 className="mt-4 font-display text-[58px] leading-[1.06] font-medium text-obsidian sm:text-[70px] lg:text-[80px] xl:text-[86px]">
                Quiet Radiance, Crafted for Generations
              </h1>
              <p className="mt-6 max-w-3xl text-[20px] leading-relaxed text-obsidian/85 sm:text-[22px]">
                Solid 18K gold, GIA-certified diamonds, and luminous Palawan
                Golden South Sea pearls—designed with architectural restraint
                and previewable through our Virtual Try-On Studio.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Button
                  asChild
                  size="lg"
                  className="h-12 bg-obsidian px-8 text-[17px] font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90 sm:h-[52px] sm:text-[18px]"
                >
                  <Link href="/shop">
                    Shop Collection
                    <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-12 border-obsidian/35 bg-ivory/92 px-8 text-[17px] font-medium tracking-[0.15em] text-obsidian uppercase backdrop-blur-sm hover:border-gold hover:bg-champagne sm:h-[52px] sm:text-[18px]"
                >
                  <Link href="/best-sellers">Discover Best Sellers</Link>
                </Button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-7 text-[18px] text-obsidian/85">
                <Link
                  href="/viewer"
                  className="inline-flex items-center gap-2 font-medium underline-offset-4 hover:text-obsidian hover:underline"
                >
                  <Columns2 className="size-4.5 text-gold-deep" aria-hidden="true" />
                  Split-Screen Catalog Viewer
                </Link>
                <Link
                  href="/try-on"
                  className="inline-flex items-center gap-2 font-medium underline-offset-4 hover:text-obsidian hover:underline"
                >
                  <Sparkles className="size-4.5 text-gold-deep" aria-hidden="true" />
                  Virtual Try-On Studio
                </Link>
              </div>
            </FadeInSection>
          </Container>
        </div>
      </section>

      {/* 2. BEST SELLERS (with live sort & filter) */}
      <section className="atelier-section border-b border-sand/80">
        <Container>
          <div className="mb-8 max-w-4xl sm:mb-10">
            <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
              Most Coveted Pieces
            </p>
            <h2 className="mt-2 font-display text-[40px] font-medium text-obsidian sm:text-[46px]">
              Best Sellers
            </h2>
            <p className="mt-3 text-[19px] leading-relaxed text-taupe sm:text-[20px]">
              Our most cherished daily signatures and bridal heirlooms, chosen
              by clients across Metro Manila, Cebu, and Davao.
            </p>
          </div>

          <BestSellersSection
            products={bestsellers.length > 0 ? bestsellers : products}
          />
        </Container>
      </section>

      {/* 3. SHOP BY CATEGORY (6 categories) */}
      <section className="atelier-section border-b border-sand/80 bg-champagne/40">
        <Container>
          <div className="mb-7 flex flex-col justify-between gap-4 sm:mb-8 sm:flex-row sm:items-end">
            <div>
              <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
                Curated Forms
              </p>
              <h2 className="mt-2 font-display text-[40px] font-medium text-obsidian sm:text-[46px]">
                Shop by Category
              </h2>
            </div>
            <Link
              href="/categories"
              className="inline-flex items-center gap-2 text-[17px] font-medium tracking-[0.15em] text-obsidian uppercase underline-offset-4 hover:text-gold-deep hover:underline"
            >
              All Categories
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="group relative overflow-hidden rounded-md border border-sand bg-alabaster transition-all duration-300 hover:border-gold/80 hover:shadow-[0_12px_32px_-16px_rgba(36,34,31,0.12)]"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-champagne/45">
                  <Image
                    src={category.imageUrl}
                    alt={category.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                </div>
                <div className="flex items-center justify-between gap-4 p-5 sm:p-6">
                  <div>
                    <h3 className="font-serif text-[30px] font-medium text-obsidian sm:text-[32px]">
                      {category.name}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-[18px] leading-relaxed text-taupe">
                      {category.description}
                    </p>
                  </div>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-sand text-obsidian transition-colors group-hover:border-gold group-hover:bg-champagne">
                    <ArrowRight className="size-4.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* 4. FEATURED COLLECTIONS (5 named collections) */}
      <section className="atelier-section border-b border-sand/80">
        <Container>
          <div className="mb-7 flex flex-col justify-between gap-4 sm:mb-8 sm:flex-row sm:items-end">
            <div>
              <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
                Seasonal &amp; Signature Capsules
              </p>
              <h2 className="mt-2 font-display text-[40px] font-medium text-obsidian sm:text-[46px]">
                Featured Collections
              </h2>
            </div>
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 text-[17px] font-medium tracking-[0.15em] text-obsidian uppercase underline-offset-4 hover:text-gold-deep hover:underline"
            >
              Explore Collections
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {collections.map((collection, idx) => (
              <Link
                key={collection.id}
                href={`/collections/${collection.slug}`}
                className="group flex flex-col justify-between rounded-md border border-sand bg-alabaster p-6 transition-all duration-300 hover:border-gold hover:bg-champagne/30"
              >
                <div>
                  <span className="text-[16px] font-medium tracking-[0.2em] text-gold-deep uppercase">
                    0{idx + 1}
                  </span>
                  <h3 className="mt-3 font-serif text-[30px] font-medium text-obsidian">
                    {collection.name}
                  </h3>
                  <p className="mt-2.5 text-[18px] leading-relaxed text-taupe">
                    {collection.description}
                  </p>
                </div>
                <span className="mt-6 inline-flex items-center gap-1.5 text-[16px] font-medium tracking-[0.16em] text-obsidian uppercase transition-colors group-hover:text-gold-deep">
                  Discover
                  <ArrowRight className="size-4" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* 5. VIRTUAL TRY-ON & SPLIT VIEWER PROMOTION */}
      <section className="atelier-section border-b border-sand/80 bg-champagne/60">
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <Badge
                variant="outline"
                className="border-gold/70 bg-ivory px-3.5 py-1.5 text-[16px] font-medium tracking-[0.18em] text-obsidian uppercase"
              >
                <Sparkles className="mr-1.5 size-3.5 text-gold-deep" aria-hidden="true" />
                Virtual Try-On Studio
              </Badge>
              <h2 className="mt-4 font-display text-[40px] leading-tight font-medium text-obsidian sm:text-[46px]">
                Preview Proportions Before It Arrives at Your Door
              </h2>
              <p className="mt-4 text-[19px] leading-relaxed text-taupe sm:text-[20px]">
                Experience earrings, necklaces, rings, and bracelets on studio
                models, your own uploaded photograph, or live browser camera
                tracking powered by MediaPipe landmark detection—with full
                manual micro-adjustments and zero server photo uploads.
              </p>

              <ul className="mt-6 space-y-3 text-[19px] text-obsidian/85">
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="size-5 shrink-0 text-gold-deep" aria-hidden="true" />
                  Face, neck, hand/finger, and wrist positioning guides
                </li>
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="size-5 shrink-0 text-gold-deep" aria-hidden="true" />
                  100% browser-local processing — personal photos stay private
                </li>
                <li className="flex items-center gap-3">
                  <CheckCircle2 className="size-5 shrink-0 text-gold-deep" aria-hidden="true" />
                  Switch pieces instantly and add your favorite straight to bag
                </li>
              </ul>

              <div className="mt-8 flex flex-wrap gap-4">
                <Button
                  asChild
                  size="lg"
                  className="h-12 bg-obsidian px-8 text-[17px] font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90 sm:h-[52px]"
                >
                  <Link href="/try-on">
                    Try It Now
                    <Sparkles className="ml-2 size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-12 border-obsidian/35 bg-ivory px-8 text-[17px] font-medium tracking-[0.15em] text-obsidian uppercase hover:border-gold hover:bg-alabaster sm:h-[52px]"
                >
                  <Link href="/viewer">
                    <Columns2 className="mr-2 size-4" aria-hidden="true" />
                    Open Split Viewer
                  </Link>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-5 lg:col-span-6">
              <div className="relative aspect-[3/4] overflow-hidden rounded-md border border-sand bg-alabaster">
                <Image
                  src="/images/vto-model-face-1.jpg"
                  alt="Virtual Try-On portrait preview for earrings and necklaces"
                  fill
                  sizes="(max-width: 1024px) 50vw, 25vw"
                  className="object-cover"
                />
                <div className="absolute inset-x-3 bottom-3 rounded-sm bg-ivory/94 px-3.5 py-2.5 text-[16.5px] font-medium text-obsidian backdrop-blur-sm">
                  Earrings &amp; Necklaces · Face &amp; Collarbone Guide
                </div>
              </div>
              <div className="relative mt-6 aspect-[3/4] overflow-hidden rounded-md border border-sand bg-alabaster">
                <Image
                  src="/images/vto-model-hand.jpg"
                  alt="Virtual Try-On hand preview for fine rings"
                  fill
                  sizes="(max-width: 1024px) 50vw, 25vw"
                  className="object-cover"
                />
                <div className="absolute inset-x-3 bottom-3 rounded-sm bg-ivory/94 px-3.5 py-2.5 text-[16.5px] font-medium text-obsidian backdrop-blur-sm">
                  Rings &amp; Bracelets · Hand &amp; Wrist Tracking
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 6. BRAND STORY */}
      <section className="atelier-section border-b border-sand/80">
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="relative aspect-[4/3] overflow-hidden rounded-md border border-sand bg-champagne lg:col-span-6">
              <Image
                src="/images/craftsmanship-story.jpg"
                alt="Master jeweler inspecting an 18K gold diamond ring with brass calipers at our Manila atelier"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>

            <div className="space-y-5 lg:col-span-6">
              <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
                Our Craftsmanship
              </p>
              <h2 className="font-display text-[40px] leading-tight font-medium text-obsidian sm:text-[46px]">
                Small-Batch Fine Jewelry, Hand-Finished in Makati
              </h2>
              <p className="text-[19px] leading-relaxed text-taupe sm:text-[20px]">
                Every Aurelia piece begins with ethically refined recycled 18K
                gold and 950 platinum, paired with GIA-certified natural
                diamonds and responsibly harvested Philippine Golden South Sea
                pearls from Palawan. We produce deliberately in small batches so
                every prong, clasp, and interior comfort edge is inspected under
                magnification before leaving our bench.
              </p>

              <div className="grid gap-4 pt-2 sm:grid-cols-3">
                <div className="rounded-md border border-sand bg-alabaster p-5">
                  <Gem className="size-6 text-gold-deep" aria-hidden="true" />
                  <p className="mt-3 font-serif text-[26px] font-medium text-obsidian">
                    Solid 18K &amp; 950 Pt
                  </p>
                  <p className="mt-1.5 text-[17.5px] leading-relaxed text-taupe">
                    Hallmarked precious metals engineered for lifetime wear.
                  </p>
                </div>
                <div className="rounded-md border border-sand bg-alabaster p-5">
                  <Award className="size-6 text-gold-deep" aria-hidden="true" />
                  <p className="mt-3 font-serif text-[26px] font-medium text-obsidian">
                    GIA &amp; Palawan Origin
                  </p>
                  <p className="mt-1.5 text-[17.5px] leading-relaxed text-taupe">
                    Certified natural diamonds &amp; authentic South Sea pearls.
                  </p>
                </div>
                <div className="rounded-md border border-sand bg-alabaster p-5">
                  <ShieldCheck className="size-6 text-gold-deep" aria-hidden="true" />
                  <p className="mt-3 font-serif text-[26px] font-medium text-obsidian">
                    Insured PH Delivery
                  </p>
                  <p className="mt-1.5 text-[17.5px] leading-relaxed text-taupe">
                    Discreet signature packaging insured door-to-door.
                  </p>
                </div>
              </div>

              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-12 border-obsidian/35 bg-alabaster px-7 text-[17px] font-medium tracking-[0.15em] text-obsidian uppercase hover:border-gold hover:bg-champagne"
              >
                <Link href="/about">
                  Read Our Story
                  <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </Container>
      </section>

      {/* 7. VERIFIED CUSTOMER REVIEWS */}
      <section className="atelier-section border-b border-sand/80 bg-champagne/35">
        <Container>
          <div className="mb-8 max-w-4xl sm:mb-10">
            <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
              Client Reflections
            </p>
            <h2 className="mt-2 font-display text-[40px] font-medium text-obsidian sm:text-[46px]">
              Verified Customer Reviews
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {reviews.slice(0, 4).map((review) => (
              <article
                key={review.id}
                className="flex flex-col justify-between rounded-md border border-sand bg-alabaster p-6"
              >
                <div>
                  <div className="flex items-center gap-1 text-gold">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`size-4 ${
                          i < review.rating
                            ? "fill-gold text-gold"
                            : "text-sand"
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <h3 className="mt-4 font-serif text-[26px] leading-snug font-medium text-obsidian">
                    “{review.title}”
                  </h3>
                  <p className="mt-2.5 text-[18.5px] leading-relaxed text-taupe">
                    {review.body}
                  </p>
                </div>

                <div className="mt-6 border-t border-sand/70 pt-4 text-[17.5px]">
                  <p className="font-medium text-obsidian">{review.authorName}</p>
                  <p className="text-[17px] text-taupe">{review.location}</p>
                  <Link
                    href={`/products/${review.productSlug}`}
                    className="mt-2 inline-block text-[17px] font-medium text-gold-deep hover:underline"
                  >
                    {review.productName}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* 8. NEWSLETTER SUBSCRIPTION */}
      <section className="atelier-section">
        <Container>
          <div className="rounded-md border border-sand bg-champagne/55 px-6 py-12 text-center sm:px-14 sm:py-16">
            <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
              Private Atelier List
            </p>
            <h2 className="mt-2.5 font-display text-[40px] font-medium text-obsidian sm:text-[46px]">
              Receive Early Access to Limited Editions
            </h2>
            <p className="mx-auto mt-3.5 max-w-3xl text-[19px] leading-relaxed text-taupe sm:text-[20px]">
              Join our private list for new capsule previews, bridal concierge
              appointments in Makati, and seasonal privileges.
            </p>
            <NewsletterForm />
          </div>
        </Container>
      </section>
    </div>
  );
}
