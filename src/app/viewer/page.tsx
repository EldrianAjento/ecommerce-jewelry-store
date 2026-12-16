import { Container } from "@/components/layout/Container";
import { SplitProductViewer } from "@/components/viewer/SplitProductViewer";
import { getCatalogProducts, getCategories } from "@/features/catalog/queries";

export const metadata = {
  title: "Interactive Split-Screen Viewer",
  description:
    "Inspect fine jewelry up close on the left while browsing, filtering, and comparing pieces instantaneously on the right.",
};

interface ViewerPageProps {
  searchParams: Promise<{
    product?: string;
    category?: string;
  }>;
}

export default async function ViewerPage({ searchParams }: ViewerPageProps) {
  const params = await searchParams;
  const [{ products }, categories] = await Promise.all([
    getCatalogProducts(),
    getCategories(),
  ]);

  return (
    <div className="bg-ivory py-8 sm:py-12">
      <Container>
        <div className="mb-6 flex flex-col justify-between gap-2.5 sm:mb-8 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
              KASÉRA Interactive Viewing Table
            </p>
            <h1 className="mt-1 font-display text-fluid-h1 font-medium text-obsidian">
              Split-Screen Product Viewer
            </h1>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-taupe sm:text-base">
            Select any piece to inspect, zoom, switch variations, or launch
            Virtual Try-On instantaneously.
          </p>
        </div>

        <SplitProductViewer
          products={products}
          categories={categories}
          initialProductSlug={params.product}
          initialCategory={params.category ?? "all"}
        />
      </Container>
    </div>
  );
}
