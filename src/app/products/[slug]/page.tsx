import { notFound } from "next/navigation";
import Link from "next/link";
import { Container } from "@/components/layout/Container";
import { ProductDetailView } from "@/components/product/ProductDetailView";
import {
  getCatalogProducts,
  getProductBySlug,
  getProductReviews,
} from "@/features/catalog/queries";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Piece Not Found" };
  return {
    title: product.name,
    description: product.shortDescription,
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [{ products }, reviews] = await Promise.all([
    getCatalogProducts(),
    getProductReviews(product.id),
  ]);

  const relatedProducts = products
    .filter((p) => p.id !== product.id)
    .sort(
      (a, b) =>
        Number(b.categorySlug === product.categorySlug) -
        Number(a.categorySlug === product.categorySlug)
    )
    .slice(0, 4);

  return (
    <div className="bg-ivory py-6 sm:py-10 lg:py-12">
      <Container>
        <nav
          aria-label="Breadcrumb"
          className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-taupe sm:mb-7 sm:gap-2 sm:text-sm"
        >
          <Link href="/" className="hover:text-obsidian">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/shop" className="hover:text-obsidian">
            Shop
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href={`/categories/${product.categorySlug}`}
            className="hover:text-obsidian"
          >
            {product.categoryName}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="font-medium text-obsidian">
            {product.name}
          </span>
        </nav>

        <ProductDetailView
          product={product}
          reviews={reviews}
          relatedProducts={relatedProducts}
        />
      </Container>
    </div>
  );
}
