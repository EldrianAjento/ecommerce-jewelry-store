"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  submitVerifiedReviewAction,
  type ReviewActionResult,
} from "@/features/orders/review-action";

const initial: ReviewActionResult = { status: "idle", message: "" };

export function VerifiedReviewForm({
  productId,
  productName,
}: {
  productId: string;
  productName: string;
}) {
  const [state, action, pending] = useActionState(
    submitVerifiedReviewAction,
    initial
  );

  return (
    <form
      action={action}
      className="mt-3 space-y-3 rounded-md border border-sand/80 bg-ivory p-4"
    >
      <input type="hidden" name="productId" value={productId} />
      <p className="text-xs font-semibold tracking-[0.14em] text-gold-deep uppercase">
        Review {productName}
      </p>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor={`rating-${productId}`}>Rating</Label>
          <select
            id={`rating-${productId}`}
            name="rating"
            defaultValue="5"
            disabled={pending}
            className="h-10 w-full rounded-md border border-sand bg-alabaster px-3 text-sm text-obsidian"
          >
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor={`title-${productId}`}>Headline</Label>
          <Input
            id={`title-${productId}`}
            name="title"
            required
            disabled={pending}
            placeholder="Exceptional craftsmanship and comfortable fit"
            className="border-sand bg-alabaster"
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor={`body-${productId}`}>Your Review</Label>
        <Textarea
          id={`body-${productId}`}
          name="body"
          rows={3}
          required
          disabled={pending}
          placeholder="Share your impression of the finish, sizing, and packaging..."
          className="border-sand bg-alabaster"
        />
      </div>

      {state.status === "error" ? (
        <p role="alert" className="text-xs font-medium text-burgundy">
          {state.message}
        </p>
      ) : null}

      {state.status === "success" ? (
        <p role="status" className="text-xs font-medium text-emerald">
          {state.message}
        </p>
      ) : null}

      <Button
        type="submit"
        size="sm"
        disabled={pending}
        className="bg-obsidian text-xs tracking-[0.14em] text-ivory uppercase hover:bg-obsidian/90"
      >
        {pending ? "Submitting..." : "Submit Verified Review"}
      </Button>
    </form>
  );
}
