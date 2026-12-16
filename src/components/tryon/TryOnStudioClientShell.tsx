"use client";

import dynamic from "next/dynamic";
import type { CatalogProduct, VtoPresetModel } from "@/types/catalog";

const TryOnStudioDynamic = dynamic(
  () =>
    import("@/components/tryon/TryOnStudio").then((mod) => mod.TryOnStudio),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,58%)_minmax(0,42%)] xl:grid-cols-[minmax(0,60%)_minmax(0,40%)]">
        <div className="aspect-[3/4] max-h-[68svh] animate-pulse rounded-md border border-sand bg-champagne/50 lg:max-h-[760px]" />
        <div className="h-96 animate-pulse rounded-md border border-sand bg-alabaster" />
      </div>
    ),
  }
);

interface TryOnStudioClientShellProps {
  products: CatalogProduct[];
  presetModels: VtoPresetModel[];
  initialProductSlug?: string;
}

export function TryOnStudioClientShell(props: TryOnStudioClientShellProps) {
  return <TryOnStudioDynamic {...props} />;
}
