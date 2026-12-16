import { Container } from "@/components/layout/Container";

export default function RootLoading() {
  return (
    <Container className="py-20">
      <div
        role="status"
        aria-live="polite"
        className="mx-auto max-w-3xl space-y-6 animate-pulse"
      >
        <div className="mx-auto h-6 w-44 rounded-full bg-champagne" />
        <div className="mx-auto h-12 w-3/4 rounded-md bg-champagne" />
        <div className="mx-auto h-5 w-2/3 rounded-md bg-champagne/80" />
        <span className="sr-only">Loading KASÉRA — Fine Jewelry...</span>
      </div>
    </Container>
  );
}
