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
    <div className="bg-ivory py-10 sm:py-14">
      <Container>
        <div className="mb-8 max-w-3xl">
          <p className="text-[16px] font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-[17px]">
            Browser-Native Fitting Experience
          </p>
          <h1 className="mt-1.5 font-display text-[50px] leading-[1.1] font-medium text-obsidian sm:text-[60px]">
            Virtual Try-On Studio
          </h1>
          <p className="mt-3 text-[19px] leading-relaxed text-taupe sm:text-[20px]">
            Preview earrings, necklaces, rings, and bracelets across curated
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
