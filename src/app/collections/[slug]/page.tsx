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
    <div className="bg-ivory py-12 sm:py-16">
      <Container>
        <div className="mb-8 max-w-3xl sm:mb-10">
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Collection
          </p>
          <h1 className="mt-2 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            {collection.name}
          </h1>
          <p className="mt-3 text-[19px] leading-relaxed text-taupe sm:text-[20px]">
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
