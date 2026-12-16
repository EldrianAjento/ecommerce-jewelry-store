import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { getCategories } from "@/features/catalog/queries";

export const metadata = {
  title: "Shop by Category",
  description:
    "Browse rings, necklaces, earrings, bracelets, pendants, and watches.",
};

export default async function CategoriesIndexPage() {
  const categories = await getCategories();

  return (
    <div className="bg-ivory py-8 sm:py-12 lg:py-14">
      <Container>
        <div className="mb-6 max-w-3xl sm:mb-9">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Curated Forms
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            Shop by Category
          </h1>
        </div>

        {categories.length === 0 ? (
          <div className="rounded-md border border-sand bg-alabaster px-6 py-16 text-center">
            <p className="font-serif text-fluid-h3 text-obsidian">
              Categories are currently being curated
            </p>
            <p className="mt-2 text-sm text-taupe sm:text-base">
              Explore our full fine jewelry catalog while new category showcases
              are prepared.
            </p>
            <Link
              href="/shop"
              className="mt-6 inline-flex h-11 items-center justify-center rounded-md bg-obsidian px-6 text-xs font-medium tracking-[0.16em] text-ivory uppercase transition-colors hover:bg-obsidian/90 sm:text-sm"
            >
              Browse All Pieces
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/categories/${cat.slug}`}
                className="group overflow-hidden rounded-md border border-sand bg-alabaster transition-colors hover:border-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                <div className="relative aspect-[4/3] bg-champagne/45">
                  <Image
                    src={cat.imageUrl}
                    alt={cat.name}
                    fill
                    sizes="(max-width: 480px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="flex items-center justify-between gap-3 p-4 sm:p-6">
                  <div className="min-w-0">
                    <h2 className="font-serif text-fluid-h3 font-medium text-obsidian">
                      {cat.name}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-taupe sm:text-sm">
                      {cat.description}
                    </p>
                  </div>
                  <ArrowRight
                    className="size-4.5 shrink-0 text-gold-deep"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Container>
    </div>
  );
}
