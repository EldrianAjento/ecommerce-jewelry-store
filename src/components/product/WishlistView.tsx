"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { useStore } from "@/components/providers/StoreProvider";
import { Button } from "@/components/ui/button";
import type { CatalogProduct } from "@/types/catalog";

interface WishlistViewProps {
  products: CatalogProduct[];
}

export function WishlistView({ products }: WishlistViewProps) {
  const { wishlistIds } = useStore();
  const saved = products.filter((p) => wishlistIds.includes(p.id));

  if (saved.length === 0) {
    return (
      <div className="rounded-md border border-sand bg-alabaster px-5 py-16 text-center sm:px-6 sm:py-20">
        <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full border border-sand bg-champagne/70 text-gold-deep">
          <Heart className="size-6" aria-hidden="true" />
        </span>
        <h2 className="font-serif text-fluid-h2 font-medium text-obsidian">
          Your wishlist is empty
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-taupe sm:text-base">
          Tap the heart icon on any piece to curate your personal fine jewelry
          selection for later comparison or gifting.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild className="w-full bg-obsidian text-ivory hover:bg-obsidian/90 sm:w-auto">
            <Link href="/shop">Explore Shop</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="w-full border-gold/70 bg-ivory text-obsidian hover:bg-champagne sm:w-auto"
          >
            <Link href="/viewer">Open Split Viewer</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2.5 min-[375px]:gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
      {saved.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
