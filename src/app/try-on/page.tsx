import { Container } from "@/components/layout/Container";
import { TryOnStudioClientShell } from "@/components/tryon/TryOnStudioClientShell";
import {
  getCatalogProducts,
  getVtoPresetModels,
} from "@/features/catalog/queries";

export const metadata = {
  title: "Virtual Try-On Studio",
  description:
    "Preview earrings, necklaces, rings, and bracelets on studio models, your uploaded photograph, or live browser camera using MediaPipe landmark detection.",
};

interface TryOnPageProps {
  searchParams: Promise<{ product?: string }>;
}

export default async function TryOnPage({ searchParams }: TryOnPageProps) {
  const params = await searchParams;
  const [{ products }, presetModels] = await Promise.all([
    getCatalogProducts(),
    getVtoPresetModels(),
  ]);

  return (
    <div className="bg-ivory py-6 sm:py-10 lg:py-12">
      <Container>
        <div className="mb-5 max-w-3xl sm:mb-7">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            Browser-Native Fitting Experience
          </p>
          <h1 className="mt-1 font-display text-fluid-h1 font-medium text-obsidian">
            Virtual Try-On Studio
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-taupe sm:text-base">
            Preview earrings, necklaces, rings, and bracelets across calibrated
            studio models, your own browser-local photo, or live camera tracking
            with full manual fit adjustments.
          </p>
        </div>

        <TryOnStudioClientShell
          products={products}
          presetModels={presetModels}
          initialProductSlug={params.product}
        />
      </Container>
    </div>
  );
}
