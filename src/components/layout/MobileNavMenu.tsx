"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Gem,
  Heart,
  Menu,
  Search,
  Shield,
  ShoppingBag,
  Sparkles,
  User,
} from "lucide-react";
import { isNavHrefActive } from "@/components/layout/DesktopNavLinks";
import { useStore } from "@/components/providers/StoreProvider";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface NavItem {
  label: string;
  href: string;
}

interface MobileNavMenuProps {
  items: readonly NavItem[];
  isAuthenticated: boolean;
  isAdmin: boolean;
}

const UTILITY_ITEM_CLASS =
  "flex min-h-[44px] w-full items-center rounded-md px-3.5 py-2.5 text-left text-sm font-medium text-obsidian transition-colors hover:bg-champagne focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";

export function MobileNavMenu({
  items,
  isAuthenticated,
  isAdmin,
}: MobileNavMenuProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() ?? "/";
  const { totalItems, wishlistIds, setCartDrawerOpen, setSearchOpen } =
    useStore();

  function openDeferredModal(opener: () => void) {
    setOpen(false);
    // Defer opening the next Radix Dialog/Sheet until this Sheet releases focus trap cleanly
    requestAnimationFrame(() => {
      requestAnimationFrame(opener);
    });
  }

  return (
    <div className="xl:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open navigation menu"
            className="size-10 text-obsidian hover:bg-champagne sm:size-11"
          >
            <Menu className="size-5.5" aria-hidden="true" />
          </Button>
        </SheetTrigger>

        <SheetContent
          side="left"
          className="flex w-[min(86vw,340px)] flex-col border-r border-sand bg-ivory p-0"
        >
          <SheetHeader className="border-b border-sand px-5 py-4 text-left">
            <SheetTitle className="flex items-center gap-2.5 font-serif text-2xl font-medium tracking-[0.14em] text-obsidian">
              <span className="flex size-8 items-center justify-center rounded-full border border-gold/60 bg-champagne text-gold-deep">
                <Gem className="size-4" aria-hidden="true" />
              </span>
              KASÉRA
            </SheetTitle>
            <SheetDescription className="text-xs tracking-[0.18em] text-taupe uppercase">
              Fine Jewelry · Philippines · PHP (₱)
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-4 py-4">
            <nav aria-label="Mobile navigation">
              <ul className="space-y-1">
                {items.map((item) => {
                  const isActive = isNavHrefActive(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setOpen(false)}
                        className={`flex min-h-[44px] items-center justify-between rounded-md px-3.5 py-2.5 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                          isActive
                            ? "bg-champagne/80 text-obsidian"
                            : "text-obsidian hover:bg-champagne"
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          {item.href === "/try-on" ? (
                            <Sparkles
                              className="size-4 text-gold-deep"
                              aria-hidden="true"
                            />
                          ) : null}
                          {item.label}
                        </span>
                        {isActive ? (
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full bg-gold-deep"
                          />
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <Separator className="my-4 bg-sand" />

            <div className="space-y-1">
              <p className="px-3.5 pb-1 text-xs font-semibold tracking-[0.16em] text-taupe uppercase">
                Client Utilities
              </p>

              <button
                type="button"
                onClick={() => openDeferredModal(() => setSearchOpen(true))}
                className={`${UTILITY_ITEM_CLASS} gap-3`}
              >
                <Search className="size-4 text-gold-deep" aria-hidden="true" />
                Search Catalog
              </button>

              <Link
                href="/wishlist"
                onClick={() => setOpen(false)}
                className={`${UTILITY_ITEM_CLASS} justify-between`}
              >
                <span className="inline-flex items-center gap-3">
                  <Heart className="size-4 text-gold-deep" aria-hidden="true" />
                  Saved Wishlist
                </span>
                {wishlistIds.length > 0 ? (
                  <span className="price-php rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-ivory">
                    {wishlistIds.length}
                  </span>
                ) : null}
              </Link>

              <button
                type="button"
                onClick={() => openDeferredModal(() => setCartDrawerOpen(true))}
                className={`${UTILITY_ITEM_CLASS} justify-between`}
              >
                <span className="inline-flex items-center gap-3">
                  <ShoppingBag
                    className="size-4 text-gold-deep"
                    aria-hidden="true"
                  />
                  Shopping Bag
                </span>
                <span className="price-php rounded-full border border-sand bg-alabaster px-2 py-0.5 text-xs font-semibold text-obsidian">
                  {totalItems}
                </span>
              </button>

              <Link
                href={isAuthenticated ? "/account" : "/login"}
                onClick={() => setOpen(false)}
                className={`${UTILITY_ITEM_CLASS} gap-3`}
              >
                <User className="size-4 text-gold-deep" aria-hidden="true" />
                {isAuthenticated ? "My Account & Orders" : "Sign In / Register"}
              </Link>

              {isAdmin ? (
                <Link
                  href="/admin"
                  onClick={() => setOpen(false)}
                  className={`${UTILITY_ITEM_CLASS} gap-3 text-gold-deep`}
                >
                  <Shield className="size-4" aria-hidden="true" />
                  Admin Dashboard
                </Link>
              ) : null}
            </div>
          </div>

          <div className="border-t border-sand bg-champagne/40 px-5 py-3.5 text-xs text-taupe">
            Insured Nationwide PH Delivery · PayMongo Secured
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
