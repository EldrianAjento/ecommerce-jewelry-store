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
        <div className="relative min-h-[520px] w-full sm:min-h-[640px] lg:min-h-[760px] xl:min-h-[820px]">
          <Image
            src="/images/hero-campaign.jpg"
            alt="KASÉRA — Fine Jewelry 18K gold South Sea pearl necklace and diamond solitaire ring in warm sunlight"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-ivory/96 via-ivory/88 to-ivory/45 sm:via-ivory/76 sm:to-ivory/15"
            aria-hidden="true"
          />

          <Container className="relative z-10 flex min-h-[520px] items-center py-12 sm:min-h-[640px] sm:py-16 lg:min-h-[760px] lg:py-20 xl:min-h-[820px]">
            <div className="max-w-3xl xl:max-w-4xl">
              <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
                KASÉRA · Fine Jewelry
              </p>
              <h1 className="mt-3 font-display text-fluid-hero font-medium text-obsidian sm:mt-4">
                Quiet Radiance, Crafted for Generations
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-obsidian/85 sm:mt-6 sm:text-lg">
                Inspired by founders Kamil and Sarah—solid 18K gold,
                GIA-certified diamonds, and luminous Palawan Golden South Sea
                pearls designed with architectural restraint and previewable in
                our Virtual Try-On Studio.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                <Button
                  asChild
                  size="lg"
                  className="h-11 w-full bg-obsidian px-6 text-xs font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90 sm:h-[52px] sm:w-auto sm:px-8 sm:text-sm"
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
                  className="h-11 w-full border-obsidian/35 bg-ivory/92 px-6 text-xs font-medium tracking-[0.15em] text-obsidian uppercase backdrop-blur-sm hover:border-gold hover:bg-champagne sm:h-[52px] sm:w-auto sm:px-8 sm:text-sm"
                >
                  <Link href="/best-sellers">Discover Best Sellers</Link>
                </Button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs text-obsidian/85 sm:mt-8 sm:text-sm">
                <Link
                  href="/viewer"
                  className="inline-flex items-center gap-2 font-medium underline-offset-4 hover:text-obsidian hover:underline"
                >
                  <Columns2 className="size-4 text-gold-deep" aria-hidden="true" />
                  Split-Screen Catalog Viewer
                </Link>
                <Link
                  href="/try-on"
                  className="inline-flex items-center gap-2 font-medium underline-offset-4 hover:text-obsidian hover:underline"
                >
                  <Sparkles className="size-4 text-gold-deep" aria-hidden="true" />
                  Virtual Try-On Studio
                </Link>
              </div>
            </div>
          </Container>
        </div>
      </section>

      {/* 2. BEST SELLERS (with live sort & filter) */}
      <section className="atelier-section border-b border-sand/80">
        <Container>
          <div className="mb-6 max-w-3xl sm:mb-9">
            <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
              Most Coveted Pieces
            </p>
            <h2 className="mt-1.5 font-display text-fluid-h2 font-medium text-obsidian">
              Best Sellers
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-taupe sm:text-base">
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
          <div className="mb-6 flex flex-col justify-between gap-3 sm:mb-8 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
                Curated Forms
              </p>
              <h2 className="mt-1.5 font-display text-fluid-h2 font-medium text-obsidian">
                Shop by Category
              </h2>
            </div>
            <Link
              href="/categories"
              className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.15em] text-obsidian uppercase underline-offset-4 hover:text-gold-deep hover:underline sm:text-sm"
            >
              All Categories
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6">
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
                    sizes="(max-width: 480px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                </div>
                <div className="flex items-center justify-between gap-3 p-4 sm:p-5">
                  <div className="min-w-0">
                    <h3 className="font-serif text-fluid-h3 font-medium text-obsidian">
                      {category.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-taupe sm:text-sm">
                      {category.description}
                    </p>
                  </div>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-sand text-obsidian transition-colors group-hover:border-gold group-hover:bg-champagne sm:size-10">
                    <ArrowRight className="size-4" aria-hidden="true" />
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
          <div className="mb-6 flex flex-col justify-between gap-3 sm:mb-8 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
                Seasonal &amp; Signature Capsules
              </p>
              <h2 className="mt-1.5 font-display text-fluid-h2 font-medium text-obsidian">
                Featured Collections
              </h2>
            </div>
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.15em] text-obsidian uppercase underline-offset-4 hover:text-gold-deep hover:underline sm:text-sm"
            >
              Explore Collections
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-5">
            {collections.map((collection, idx) => (
              <Link
                key={collection.id}
                href={`/collections/${collection.slug}`}
                className="group flex flex-col justify-between rounded-md border border-sand bg-alabaster p-5 transition-all duration-300 hover:border-gold hover:bg-champagne/30 sm:p-6"
              >
                <div>
                  <span className="text-xs font-medium tracking-[0.2em] text-gold-deep uppercase">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-2 font-serif text-fluid-h3 font-medium text-obsidian sm:mt-3">
                    {collection.name}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-taupe sm:text-sm">
                    {collection.description}
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.15em] text-obsidian uppercase transition-colors group-hover:text-gold-deep sm:mt-6">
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
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <Badge
                variant="outline"
                className="border-gold/70 bg-ivory px-3 py-1 text-xs font-medium tracking-[0.16em] text-obsidian uppercase"
              >
                <Sparkles className="mr-1.5 size-3.5 text-gold-deep" aria-hidden="true" />
                Virtual Try-On Studio
              </Badge>
              <h2 className="mt-3.5 font-display text-fluid-h2 font-medium text-obsidian">
                Preview Proportions Before It Arrives at Your Door
              </h2>
              <p className="mt-3.5 text-sm leading-relaxed text-taupe sm:text-base">
                Experience earrings, necklaces, rings, and bracelets on studio
                models, your own uploaded photograph, or live browser camera
                tracking powered by MediaPipe landmark detection—with full
                manual micro-adjustments and zero server photo uploads.
              </p>

              <ul className="mt-5 space-y-2.5 text-sm text-obsidian/85 sm:text-base">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4.5 shrink-0 text-gold-deep" aria-hidden="true" />
                  <span>Face, neck, hand/finger, and wrist positioning guides</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4.5 shrink-0 text-gold-deep" aria-hidden="true" />
                  <span>100% browser-local processing — personal photos stay private</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4.5 shrink-0 text-gold-deep" aria-hidden="true" />
                  <span>Switch pieces instantly and add your favorite straight to bag</span>
                </li>
              </ul>

              <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:gap-4">
                <Button
                  asChild
                  size="lg"
                  className="h-11 w-full bg-obsidian px-7 text-xs font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90 sm:h-[52px] sm:w-auto sm:text-sm"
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
                  className="h-11 w-full border-obsidian/35 bg-ivory px-7 text-xs font-medium tracking-[0.15em] text-obsidian uppercase hover:border-gold hover:bg-alabaster sm:h-[52px] sm:w-auto sm:text-sm"
                >
                  <Link href="/viewer">
                    <Columns2 className="mr-2 size-4" aria-hidden="true" />
                    Open Split Viewer
                  </Link>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:col-span-6">
              <div className="relative aspect-[3/4] overflow-hidden rounded-md border border-sand bg-alabaster">
                <Image
                  src="/images/vto-model-face-1.jpg"
                  alt="Virtual Try-On portrait preview for earrings and necklaces"
                  fill
                  sizes="(max-width: 1024px) 50vw, 25vw"
                  className="object-cover"
                />
                <div className="absolute inset-x-2 bottom-2 rounded-sm bg-ivory/94 px-2.5 py-1.5 text-[11px] leading-snug font-medium text-obsidian backdrop-blur-sm sm:inset-x-3 sm:bottom-3 sm:px-3 sm:py-2 sm:text-xs">
                  Earrings &amp; Necklaces · Face Guide
                </div>
              </div>
              <div className="relative mt-4 aspect-[3/4] overflow-hidden rounded-md border border-sand bg-alabaster sm:mt-6">
                <Image
                  src="/images/vto-model-hand.jpg"
                  alt="Virtual Try-On hand preview for fine rings"
                  fill
                  sizes="(max-width: 1024px) 50vw, 25vw"
                  className="object-cover"
                />
                <div className="absolute inset-x-2 bottom-2 rounded-sm bg-ivory/94 px-2.5 py-1.5 text-[11px] leading-snug font-medium text-obsidian backdrop-blur-sm sm:inset-x-3 sm:bottom-3 sm:px-3 sm:py-2 sm:text-xs">
                  Rings &amp; Bracelets · Hand &amp; Wrist
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 6. BRAND STORY */}
      <section className="atelier-section border-b border-sand/80">
        <Container>
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="relative aspect-[4/3] overflow-hidden rounded-md border border-sand bg-champagne lg:col-span-6">
              <Image
                src="/images/craftsmanship-story.jpg"
                alt="Master jeweler inspecting an 18K gold diamond ring with brass calipers for KASÉRA Fine Jewelry"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>

            <div className="space-y-4 sm:space-y-5 lg:col-span-6">
              <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
                Our Story · KASÉRA
              </p>
              <h2 className="font-display text-fluid-h2 font-medium text-obsidian">
                Inspired by Kamil &amp; Sarah, Hand-Finished in Small Batches
              </h2>
              <p className="text-sm leading-relaxed text-taupe sm:text-base">
                Born from the shared devotion of its owners, Kamil and Sarah,
                every KASÉRA piece begins with ethically refined recycled 18K
                gold and 950 platinum, paired with GIA-certified natural
                diamonds and responsibly harvested Philippine Golden South Sea
                pearls from Palawan. We produce deliberately in small batches so
                every prong, clasp, and interior comfort edge is inspected under
                magnification before leaving our bench.
              </p>

              <div className="grid gap-3.5 pt-2 sm:grid-cols-3 sm:gap-4">
                <div className="rounded-md border border-sand bg-alabaster p-4 sm:p-5">
                  <Gem className="size-5 text-gold-deep" aria-hidden="true" />
                  <p className="mt-2.5 font-serif text-lg font-medium text-obsidian sm:text-xl">
                    Solid 18K &amp; 950 Pt
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-taupe sm:text-sm">
                    Hallmarked precious metals engineered for lifetime wear.
                  </p>
                </div>
                <div className="rounded-md border border-sand bg-alabaster p-4 sm:p-5">
                  <Award className="size-5 text-gold-deep" aria-hidden="true" />
                  <p className="mt-2.5 font-serif text-lg font-medium text-obsidian sm:text-xl">
                    GIA &amp; Palawan Origin
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-taupe sm:text-sm">
                    Certified natural diamonds &amp; authentic South Sea pearls.
                  </p>
                </div>
                <div className="rounded-md border border-sand bg-alabaster p-4 sm:p-5">
                  <ShieldCheck className="size-5 text-gold-deep" aria-hidden="true" />
                  <p className="mt-2.5 font-serif text-lg font-medium text-obsidian sm:text-xl">
                    Insured PH Delivery
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-taupe sm:text-sm">
                    Discreet signature packaging insured door-to-door.
                  </p>
                </div>
              </div>

              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-11 w-full border-obsidian/35 bg-alabaster px-6 text-xs font-medium tracking-[0.15em] text-obsidian uppercase hover:border-gold hover:bg-champagne sm:h-12 sm:w-auto sm:text-sm"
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
          <div className="mb-6 max-w-3xl sm:mb-9">
            <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
              Client Reflections
            </p>
            <h2 className="mt-1.5 font-display text-fluid-h2 font-medium text-obsidian">
              Verified Customer Reviews
            </h2>
          </div>

          {reviews.length === 0 ? (
            <p className="rounded-md border border-sand bg-alabaster p-8 text-center text-sm text-taupe">
              Verified client reflections will appear here soon.
            </p>
          ) : (
            <div className="grid gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {reviews.slice(0, 4).map((review) => (
                <article
                  key={review.id}
                  className="flex flex-col justify-between rounded-md border border-sand bg-alabaster p-5 sm:p-6"
                >
                  <div>
                    <div
                      className="flex items-center gap-1 text-gold"
                      aria-label={`Rated ${review.rating} out of 5 stars`}
                    >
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
                    <h3 className="mt-3.5 font-serif text-xl leading-snug font-medium text-obsidian sm:text-2xl">
                      “{review.title}”
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-taupe">
                      {review.body}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-sand/70 pt-3.5 text-xs sm:text-sm">
                    <p className="font-medium text-obsidian">{review.authorName}</p>
                    <p className="text-taupe">{review.location}</p>
                    {review.productSlug ? (
                      <Link
                        href={`/products/${review.productSlug}`}
                        className="mt-1.5 inline-block font-medium text-gold-deep hover:underline"
                      >
                        {review.productName}
                      </Link>
                    ) : (
                      <p className="mt-1.5 font-medium text-gold-deep">
                        {review.productName}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </Container>
      </section>

      {/* 8. NEWSLETTER SUBSCRIPTION */}
      <section className="atelier-section">
        <Container>
          <div className="rounded-md border border-sand bg-champagne/55 px-5 py-10 text-center sm:px-12 sm:py-14 lg:py-16">
            <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
              KASÉRA Private List
            </p>
            <h2 className="mt-2 font-display text-fluid-h2 font-medium text-obsidian">
              Receive Early Access to Limited Editions
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-taupe sm:text-base">
              Join our private list for new capsule previews, private bridal
              concierge appointments, and seasonal privileges.
            </p>
            <NewsletterForm />
          </div>
        </Container>
      </section>
    </div>
  );
}
