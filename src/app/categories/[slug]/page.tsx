import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopCatalogView } from "@/components/catalog/ShopCatalogView";
import { Container } from "@/components/layout/Container";
import {
  getCatalogProducts,
  getCategories,
  getCollections,
} from "@/features/catalog/queries";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const categories = await getCategories();
  const category = categories.find((c) => c.slug === slug);
  if (!category) return { title: "Category Not Found" };
  return {
    title: category.name,
    description: category.description,
  };
}

export default async function CategoryDetailPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const [{ products }, categories, collections] = await Promise.all([
    getCatalogProducts(),
    getCategories(),
    getCollections(),
  ]);

  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  return (
    <div className="bg-ivory py-8 sm:py-12 lg:py-14">
      <Container>
        <div className="mb-6 max-w-3xl sm:mb-9">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Category
          </p>
          <h1 className="mt-1.5 font-display text-fluid-h1 font-medium text-obsidian">
            {category.name}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-taupe sm:text-base">
            {category.description}
          </p>
        </div>

        <ShopCatalogView
          products={products}
          categories={categories}
          collections={collections}
          initialCategory={category.slug}
          lockCategory
        />
      </Container>
    </div>
  );
}
