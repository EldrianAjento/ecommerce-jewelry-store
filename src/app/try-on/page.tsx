import { z } from "zod";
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

const tryOnSearchParamsSchema = z.object({
  product: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => (Array.isArray(v) ? v[0] : v)?.trim() ?? ""),
});

interface TryOnPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function TryOnPage({ searchParams }: TryOnPageProps) {
  const rawParams = await searchParams;
  const parsed = tryOnSearchParamsSchema.safeParse(rawParams);
  const [{ products }, presetModels] = await Promise.all([
    getCatalogProducts(),
    getVtoPresetModels(),
  ]);

  const rawSlug = parsed.success ? parsed.data.product : "";
  const safeProductSlug = products.some(
    (p) => p.slug === rawSlug && p.isVtoEnabled
  )
    ? rawSlug
    : undefined;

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
          initialProductSlug={safeProductSlug}
        />
      </Container>
    </div>
  );
}
