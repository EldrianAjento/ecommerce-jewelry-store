"use client";

import { useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trackGuestOrderAction, type OrderLookupResult } from "@/features/orders/actions";
import { formatPhpFromCentavos } from "@/lib/money";

export function OrderTrackForm() {
  const [result, setResult] = useState<OrderLookupResult | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const fd = new FormData(event.currentTarget);
    try {
      const res = await trackGuestOrderAction({
        orderNumber: String(fd.get("orderNumber") ?? ""),
        email: String(fd.get("email") ?? ""),
      });
      setResult(res);
    } catch {
      setResult({
        found: false,
        message: "Unable to reach KASÉRA records right now. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-md border border-sand bg-alabaster p-6"
      >
        <div className="space-y-1.5">
          <Label htmlFor="track-number">Order Reference Number</Label>
          <Input
            id="track-number"
            name="orderNumber"
            required
            placeholder="AUR-20261215-8F4A2C"
            className="border-sand bg-ivory font-mono uppercase"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="track-email">Checkout Email Address</Label>
          <Input
            id="track-email"
            name="email"
            type="email"
            required
            placeholder="clara@example.ph"
            className="border-sand bg-ivory"
          />
        </div>

        <Button
          type="submit"
          disabled={loading}
          className="w-full bg-obsidian text-xs font-medium tracking-[0.18em] text-ivory uppercase hover:bg-obsidian/90"
        >
          <Search className="mr-2 size-3.5" aria-hidden="true" />
          {loading ? "Checking KASÉRA Records..." : "Locate Order"}
        </Button>
      </form>

      {result ? (
        result.found && result.order ? (
          <div className="space-y-3 rounded-md border border-gold/60 bg-alabaster p-6 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-mono font-semibold text-obsidian">
                {result.order.orderNumber}
              </span>
              <span className="rounded-full bg-champagne px-3 py-0.5 text-xs font-medium text-obsidian uppercase">
                {result.order.status.replaceAll("_", " ")}
              </span>
            </div>
            <p className="text-xs text-taupe">
              Payment Status:{" "}
              <strong className="text-obsidian uppercase">
                {result.order.paymentStatus.replaceAll("_", " ")}
              </strong>
            </p>
            <p className="price-php text-sm font-semibold text-obsidian">
              Total: {formatPhpFromCentavos(result.order.totalCentavos)}
            </p>
            {result.order.trackingNumber ? (
              <p className="text-xs text-taupe">
                Courier: {result.order.courierName} · Tracking:{" "}
                <span className="font-mono text-obsidian">
                  {result.order.trackingNumber}
                </span>
              </p>
            ) : null}
          </div>
        ) : (
          <p
            role="alert"
            className="rounded-md border border-burgundy/40 bg-burgundy/5 p-4 text-xs text-burgundy"
          >
            {result.message}
          </p>
        )
      ) : null}
    </div>
  );
}
