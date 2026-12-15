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
      <div className="rounded-md border border-sand bg-alabaster px-6 py-20 text-center">
        <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full border border-sand bg-champagne/70 text-gold-deep">
          <Heart className="size-6" aria-hidden="true" />
        </span>
        <h2 className="font-serif text-2xl font-medium text-obsidian">
          Your wishlist is empty
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-taupe">
          Tap the heart icon on any piece to curate your personal fine jewelry
          selection for later comparison or gifting.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button asChild className="bg-obsidian text-ivory hover:bg-obsidian/90">
            <Link href="/shop">Explore Shop</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-gold/70 bg-ivory text-obsidian hover:bg-champagne"
          >
            <Link href="/viewer">Open Split Viewer</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-7">
      {saved.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
