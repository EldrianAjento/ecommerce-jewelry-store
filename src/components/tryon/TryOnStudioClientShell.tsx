"use client";

import dynamic from "next/dynamic";
import type { CatalogProduct, VtoPresetModel } from "@/types/catalog";

const TryOnStudioDynamic = dynamic(
  () =>
    import("@/components/tryon/TryOnStudio").then((mod) => mod.TryOnStudio),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="aspect-[4/4] animate-pulse rounded-md border border-sand bg-champagne/50 lg:col-span-7" />
        <div className="h-96 animate-pulse rounded-md border border-sand bg-alabaster lg:col-span-5" />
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
