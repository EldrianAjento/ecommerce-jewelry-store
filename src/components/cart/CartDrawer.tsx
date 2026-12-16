"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatPhpFromCentavos } from "@/lib/money";

export function CartDrawer() {
  const {
    items,
    totalItems,
    subtotalCentavos,
    discountCentavos,
    appliedCouponCode,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateQuantity,
    removeFromCart,
  } = useStore();

  const estimatedTotal = Math.max(0, subtotalCentavos - discountCentavos);

  return (
    <Sheet open={cartDrawerOpen} onOpenChange={setCartDrawerOpen}>
      <SheetContent
        side="right"
        className="flex w-full flex-col border-l border-sand bg-ivory p-0 sm:max-w-lg"
      >
        <SheetHeader className="border-b border-sand px-5 py-4 text-left sm:px-6 sm:py-5">
          <SheetTitle className="font-serif text-2xl font-medium text-obsidian sm:text-3xl">
            Shopping Bag ({totalItems})
          </SheetTitle>
          <SheetDescription className="text-xs text-taupe sm:text-sm">
            Complimentary insured delivery on Metro Manila orders ₱15,000+
          </SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <span className="mb-4 flex size-14 items-center justify-center rounded-full border border-sand bg-champagne/70 text-gold-deep">
              <ShoppingBag className="size-6" aria-hidden="true" />
            </span>
            <p className="font-serif text-2xl font-medium text-obsidian">
              Your bag is currently empty
            </p>
            <p className="mt-2 max-w-xs text-sm text-taupe">
              Explore handcrafted 18K gold, diamond, and Philippine South Sea
              pearl creations.
            </p>
            <div className="mt-6 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
              <Button
                asChild
                onClick={() => setCartDrawerOpen(false)}
                className="bg-obsidian text-ivory hover:bg-obsidian/90"
              >
                <Link href="/shop">Explore Shop</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                onClick={() => setCartDrawerOpen(false)}
                className="border-gold/70 bg-alabaster text-obsidian hover:bg-champagne"
              >
                <Link href="/try-on">Try On Virtually</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-3 sm:px-6 sm:py-4">
              <ul className="divide-y divide-sand/80">
                {items.map((item) => (
                  <li key={item.variantId} className="flex gap-3.5 py-4">
                    <Link
                      href={`/products/${item.productSlug}`}
                      onClick={() => setCartDrawerOpen(false)}
                      className="relative size-20 shrink-0 overflow-hidden rounded-sm border border-sand bg-champagne/40"
                    >
                      <Image
                        src={item.imageUrl}
                        alt={item.productName}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/products/${item.productSlug}`}
                            onClick={() => setCartDrawerOpen(false)}
                            className="line-clamp-2 font-serif text-base font-medium leading-snug text-obsidian hover:text-gold-deep sm:text-lg"
                          >
                            {item.productName}
                          </Link>
                          <p className="mt-0.5 truncate text-xs text-taupe sm:text-sm">
                            {item.variantTitle}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.variantId)}
                          aria-label={`Remove ${item.productName}`}
                          className="shrink-0 rounded-sm p-1.5 text-taupe transition-colors hover:bg-champagne hover:text-burgundy"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                        <div className="inline-flex items-center rounded-sm border border-sand bg-alabaster">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.variantId, item.quantity - 1)
                            }
                            aria-label={`Decrease quantity for ${item.productName}`}
                            className="flex size-8 items-center justify-center text-obsidian hover:bg-champagne"
                          >
                            <Minus className="size-3.5" aria-hidden="true" />
                          </button>
                          <span className="price-php w-8 text-center text-sm font-medium text-obsidian">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.variantId, item.quantity + 1)
                            }
                            disabled={item.quantity >= Math.min(item.maxStock, 20)}
                            aria-label={`Increase quantity for ${item.productName}`}
                            className="flex size-8 items-center justify-center text-obsidian hover:bg-champagne disabled:opacity-40"
                          >
                            <Plus className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <p className="price-php text-sm font-semibold text-obsidian sm:text-base">
                          {formatPhpFromCentavos(
                            item.unitPriceCentavos * item.quantity
                          )}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <SheetFooter className="flex-col gap-3 border-t border-sand bg-alabaster px-5 py-4 sm:flex-col sm:px-6 sm:py-5">
              <div className="w-full space-y-1.5 text-sm">
                <div className="flex justify-between text-taupe">
                  <span>Subtotal</span>
                  <span className="price-php text-obsidian">
                    {formatPhpFromCentavos(subtotalCentavos)}
                  </span>
                </div>
                {appliedCouponCode && discountCentavos > 0 ? (
                  <div className="flex justify-between text-emerald">
                    <span>Privilege ({appliedCouponCode})</span>
                    <span className="price-php">
                      -{formatPhpFromCentavos(discountCentavos)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between text-xs text-taupe">
                  <span>Insured Shipping</span>
                  <span>Calculated at checkout</span>
                </div>
                <Separator className="my-2 bg-sand" />
                <div className="flex justify-between font-medium text-obsidian">
                  <span>Estimated Total (VAT incl.)</span>
                  <span className="price-php text-base font-semibold">
                    {formatPhpFromCentavos(estimatedTotal)}
                  </span>
                </div>
              </div>

              <div className="grid w-full grid-cols-2 gap-2.5 pt-1">
                <Button
                  asChild
                  variant="outline"
                  onClick={() => setCartDrawerOpen(false)}
                  className="h-11 border-sand bg-ivory text-sm text-obsidian hover:bg-champagne"
                >
                  <Link href="/cart">View Bag</Link>
                </Button>
                <Button
                  asChild
                  onClick={() => setCartDrawerOpen(false)}
                  className="h-11 bg-obsidian text-sm text-ivory hover:bg-obsidian/90"
                >
                  <Link href="/checkout">
                    Checkout
                    <ArrowRight className="ml-1.5 size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
