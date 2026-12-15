import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Container className="flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="text-xs font-medium tracking-[0.26em] text-gold-deep uppercase">
        404 · Not Found
      </p>
      <h1 className="mt-3 font-display text-4xl font-medium text-obsidian sm:text-5xl">
        This piece could not be found
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-taupe">
        The requested page does not exist or has not been published yet.
      </p>
      <Button
        asChild
        className="mt-8 bg-obsidian text-ivory hover:bg-obsidian/90"
      >
        <Link href="/">
          <ArrowLeft className="mr-2 size-4" aria-hidden="true" />
          Return to Atelier
        </Link>
      </Button>
    </Container>
  );
}
