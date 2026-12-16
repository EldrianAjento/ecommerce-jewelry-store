import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { getCollections } from "@/features/catalog/queries";

export const metadata = {
  title: "Featured Collections",
  description:
    "Explore New Arrivals, Everyday Essentials, Wedding, Luxury, and Gift Collections.",
};

export default async function CollectionsIndexPage() {
  const collections = await getCollections();

  return (
    <div className="bg-ivory py-8 sm:py-12 lg:py-14">
      <Container>
        <div className="mb-6 max-w-3xl sm:mb-9">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            KASÉRA Signature Capsules
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            Featured Collections
          </h1>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {collections.map((col, index) => (
            <Link
              key={col.id}
              href={`/collections/${col.slug}`}
              className="group flex flex-col justify-between rounded-md border border-sand bg-alabaster p-5 transition-colors hover:border-gold hover:bg-champagne/30 sm:p-7"
            >
              <div>
                <p className="text-xs font-medium tracking-[0.2em] text-gold-deep uppercase">
                  Collection 0{index + 1}
                </p>
                <h2 className="mt-2.5 font-serif text-fluid-h2 font-medium text-obsidian">
                  {col.name}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-taupe sm:text-base">
                  {col.description}
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-2 text-xs font-medium tracking-[0.16em] text-obsidian uppercase group-hover:text-gold-deep sm:mt-8 sm:text-sm">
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
