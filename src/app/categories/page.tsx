import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { getCategories } from "@/features/catalog/queries";

export const metadata = {
  title: "Shop by Category",
  description: "Browse rings, necklaces, earrings, bracelets, pendants, and watches.",
};

export default async function CategoriesIndexPage() {
  const categories = await getCategories();

  return (
    <div className="bg-ivory py-12 sm:py-16">
      <Container>
        <div className="mb-8 max-w-3xl sm:mb-10">
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Curated Forms
          </p>
          <h1 className="mt-2 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            Shop by Category
          </h1>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/categories/${cat.slug}`}
              className="group overflow-hidden rounded-md border border-sand bg-alabaster transition-colors hover:border-gold"
            >
              <div className="relative aspect-[4/3] bg-champagne/45">
                <Image
                  src={cat.imageUrl}
                  alt={cat.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <div className="flex items-center justify-between gap-4 p-6">
                <div>
                  <h2 className="font-serif text-[32px] font-medium text-obsidian">
                    {cat.name}
                  </h2>
                  <p className="mt-1.5 text-[18px] leading-relaxed text-taupe">
                    {cat.description}
                  </p>
                </div>
                <ArrowRight className="size-4.5 shrink-0 text-gold-deep" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </div>
  );
}
