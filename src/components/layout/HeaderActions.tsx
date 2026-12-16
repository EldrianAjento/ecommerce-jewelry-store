"use client";

import Link from "next/link";
import { Heart, Search, ShoppingBag, Shield, User } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";

interface HeaderActionsProps {
  isAuthenticated: boolean;
  isAdmin: boolean;
}

export function HeaderActions({
  isAuthenticated,
  isAdmin,
}: HeaderActionsProps) {
  const { totalItems, wishlistIds, setCartDrawerOpen, setSearchOpen } =
    useStore();

  return (
    <div className="flex items-center gap-1 min-[375px]:gap-1.5 sm:gap-2">
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        aria-label="Search jewelry catalog"
        title="Search (Ctrl+K)"
        className="flex size-9 items-center justify-center rounded-full text-obsidian transition-colors hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:size-11"
      >
        <Search className="size-5 sm:size-5.5" aria-hidden="true" />
      </button>

      <Link
        href="/wishlist"
        aria-label={`Wishlist (${wishlistIds.length} saved)`}
        className="relative hidden size-10 items-center justify-center rounded-full text-obsidian transition-colors hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:flex sm:size-11"
      >
        <Heart className="size-5 sm:size-5.5" aria-hidden="true" />
        {wishlistIds.length > 0 ? (
          <span className="price-php absolute top-0.5 right-0.5 flex size-4.5 items-center justify-center rounded-full bg-gold text-[10px] font-semibold text-ivory sm:size-5 sm:text-[11px]">
            {wishlistIds.length}
          </span>
        ) : null}
      </Link>

      <Link
        href={isAuthenticated ? "/account" : "/login"}
        aria-label={isAuthenticated ? "My Account" : "Sign In"}
        title={isAuthenticated ? "My Account" : "Account / Login"}
        className="hidden size-10 items-center justify-center rounded-full text-obsidian transition-colors hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:flex sm:size-11"
      >
        <User className="size-5 sm:size-5.5" aria-hidden="true" />
      </Link>

      {isAdmin ? (
        <Link
          href="/admin"
          aria-label="Admin Dashboard"
          title="Admin Dashboard"
          className="hidden size-10 items-center justify-center rounded-full text-gold-deep transition-colors hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold md:flex md:size-11"
        >
          <Shield className="size-5 sm:size-5.5" aria-hidden="true" />
        </Link>
      ) : null}

      <button
        type="button"
        onClick={() => setCartDrawerOpen(true)}
        aria-label={`Shopping bag with ${totalItems} items`}
        className="relative inline-flex h-9 items-center gap-1.5 rounded-full border border-sand bg-alabaster px-2.5 text-obsidian transition-colors hover:border-gold hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold min-[375px]:h-10 min-[375px]:gap-2 min-[375px]:px-3.5 sm:h-11 sm:px-4"
      >
        <ShoppingBag className="size-4.5 sm:size-5" aria-hidden="true" />
        <span className="price-php text-sm font-semibold sm:text-base">
          {totalItems}
        </span>
      </button>
    </div>
  );
}
