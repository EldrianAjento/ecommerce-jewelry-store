import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { getCollections } from "@/features/catalog/queries";

export const metadata = {
  title: "Featured Collections",
  description: "Explore New Arrivals, Everyday Essentials, Wedding, Luxury, and Gift Collections.",
};

export default async function CollectionsIndexPage() {
  const collections = await getCollections();

  return (
    <div className="bg-ivory py-12 sm:py-16">
      <Container>
        <div className="mb-8 max-w-3xl sm:mb-10">
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Signature Capsules
          </p>
          <h1 className="mt-2 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            Featured Collections
          </h1>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {collections.map((col, index) => (
            <Link
              key={col.id}
              href={`/collections/${col.slug}`}
              className="group flex flex-col justify-between rounded-md border border-sand bg-alabaster p-7 transition-colors hover:border-gold hover:bg-champagne/30"
            >
              <div>
                <p className="text-[16px] font-medium tracking-[0.2em] text-gold-deep uppercase">
                  Collection 0{index + 1}
                </p>
                <h2 className="mt-3 font-serif text-[36px] font-medium text-obsidian sm:text-[40px]">
                  {col.name}
                </h2>
                <p className="mt-3 text-[19px] leading-relaxed text-taupe">
                  {col.description}
                </p>
              </div>
              <span className="mt-8 inline-flex items-center gap-2 text-[16.5px] font-medium tracking-[0.16em] text-obsidian uppercase group-hover:text-gold-deep">
                View Pieces
                <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </Container>
    </div>
  );
}
