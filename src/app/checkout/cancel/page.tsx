import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";

export default function CheckoutCancelPage() {
  return (
    <div className="bg-ivory py-20">
      <Container className="max-w-xl text-center">
        <div className="rounded-md border border-sand bg-alabaster p-8 sm:p-10">
          <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full border border-sand bg-champagne text-gold-deep">
            <RotateCcw className="size-6" aria-hidden="true" />
          </span>
          <h1 className="font-display text-3xl font-medium text-obsidian">
            Checkout Was Cancelled
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-taupe">
            No payment was charged. Your selected fine jewelry remains in your
            shopping bag whenever you are ready to complete checkout.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Button asChild className="bg-obsidian text-ivory">
              <Link href="/checkout">Retry Checkout</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-sand bg-ivory text-obsidian hover:bg-champagne"
            >
              <Link href="/cart">Review Bag</Link>
            </Button>
          </div>
        </div>
      </Container>
    </div>
  );
}
