"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, Home, RotateCcw } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";

interface RootErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function RootError({ error, reset }: RootErrorProps) {
  useEffect(() => {
    console.error("Application error boundary triggered:", error.digest ?? error.message);
  }, [error]);

  return (
    <Container className="flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="mb-4 flex size-12 items-center justify-center rounded-full border border-burgundy/30 bg-champagne text-burgundy">
        <AlertCircle className="size-6" aria-hidden="true" />
      </span>
      <h1 className="font-display text-3xl font-medium text-obsidian">
        Something went unexpectedly quiet
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-taupe">
        We encountered an error while rendering this view. Please try again or
        return to the KASÉRA storefront.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button
          type="button"
          onClick={reset}
          className="bg-obsidian text-ivory hover:bg-obsidian/90"
        >
          <RotateCcw className="mr-2 size-4" aria-hidden="true" />
          Try Again
        </Button>
        <Button
          asChild
          variant="outline"
          className="border-sand bg-alabaster text-obsidian hover:bg-champagne"
        >
          <Link href="/">
            <Home className="mr-2 size-4" aria-hidden="true" />
            Return to Home
          </Link>
        </Button>
      </div>
    </Container>
  );
}
