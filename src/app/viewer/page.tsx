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
    <div className="bg-ivory py-10 sm:py-14">
      <Container>
        <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
              Interactive Atelier Table
            </p>
            <h1 className="mt-1.5 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
              Split-Screen Product Viewer
            </h1>
          </div>
          <p className="max-w-md text-[18.5px] leading-relaxed text-taupe">
            Select any piece on the right to inspect, zoom, switch variations,
            or launch Virtual Try-On on the left.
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
