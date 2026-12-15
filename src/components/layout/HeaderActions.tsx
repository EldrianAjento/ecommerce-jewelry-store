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
    <div className="flex items-center gap-2 sm:gap-3">
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        aria-label="Search jewelry catalog"
        title="Search (Ctrl+K)"
        className="flex size-11 items-center justify-center rounded-full text-obsidian transition-colors hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:size-12"
      >
        <Search className="size-5.5 sm:size-6" aria-hidden="true" />
      </button>

      <Link
        href="/wishlist"
        aria-label={`Wishlist (${wishlistIds.length} saved)`}
        className="relative flex size-11 items-center justify-center rounded-full text-obsidian transition-colors hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:size-12"
      >
        <Heart className="size-5.5 sm:size-6" aria-hidden="true" />
        {wishlistIds.length > 0 ? (
          <span className="price-php absolute top-0.5 right-0.5 flex size-5.5 items-center justify-center rounded-full bg-gold text-[12px] font-semibold text-ivory">
            {wishlistIds.length}
          </span>
        ) : null}
      </Link>

      <Link
        href={isAuthenticated ? "/account" : "/login"}
        aria-label={isAuthenticated ? "My Account" : "Sign In"}
        title={isAuthenticated ? "My Account" : "Account / Login"}
        className="flex size-11 items-center justify-center rounded-full text-obsidian transition-colors hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:size-12"
      >
        <User className="size-5.5 sm:size-6" aria-hidden="true" />
      </Link>

      {isAdmin ? (
        <Link
          href="/admin"
          aria-label="Admin Dashboard"
          title="Admin Dashboard"
          className="hidden size-11 items-center justify-center rounded-full text-gold-deep transition-colors hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:flex sm:size-12"
        >
          <Shield className="size-5.5 sm:size-6" aria-hidden="true" />
        </Link>
      ) : null}

      <button
        type="button"
        onClick={() => setCartDrawerOpen(true)}
        aria-label={`Shopping bag with ${totalItems} items`}
        className="relative inline-flex h-11 items-center gap-2.5 rounded-full border border-sand bg-alabaster px-4 text-obsidian transition-colors hover:border-gold hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:h-12 sm:px-5"
      >
        <ShoppingBag className="size-5.5 sm:size-6" aria-hidden="true" />
        <span className="price-php text-[17px] font-semibold sm:text-[18px]">{totalItems}</span>
      </button>
    </div>
  );
}
