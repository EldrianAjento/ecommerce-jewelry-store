import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopCatalogView } from "@/components/catalog/ShopCatalogView";
import { Container } from "@/components/layout/Container";
import {
  getCatalogProducts,
  getCategories,
  getCollections,
} from "@/features/catalog/queries";

interface CollectionPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const collections = await getCollections();
  const collection = collections.find((c) => c.slug === slug);
  if (!collection) return { title: "Collection Not Found" };
  return {
    title: collection.name,
    description: collection.description,
  };
}

export default async function CollectionDetailPage({
  params,
}: CollectionPageProps) {
  const { slug } = await params;
  const [{ products }, categories, collections] = await Promise.all([
    getCatalogProducts(),
    getCategories(),
    getCollections(),
  ]);

  const collection = collections.find((c) => c.slug === slug);
  if (!collection) notFound();

  return (
    <div className="bg-ivory py-8 sm:py-12 lg:py-14">
      <Container>
        <div className="mb-6 max-w-3xl sm:mb-9">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Collection
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            {collection.name}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-taupe sm:text-base">
            {collection.description}
          </p>
        </div>

        <ShopCatalogView
          products={products}
          categories={categories}
          collections={collections}
          initialCollection={collection.slug}
          lockCollection
        />
      </Container>
    </div>
  );
}
