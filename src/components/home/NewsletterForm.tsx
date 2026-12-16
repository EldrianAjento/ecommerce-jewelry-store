"use client";

import { useActionState, useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  subscribeNewsletterAction,
  type NewsletterActionState,
} from "@/features/newsletter/actions";

const initialState: NewsletterActionState = { status: "idle", message: "" };

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [state, formAction, pending] = useActionState(
    async (prev: NewsletterActionState, formData: FormData) => {
      const result = await subscribeNewsletterAction(prev, formData);
      if (result.status === "success") {
        setEmail("");
      }
      return result;
    },
    initialState
  );

  return (
    <form action={formAction} className="mx-auto mt-7 max-w-2xl sm:mt-9">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="newsletter-email" className="sr-only">
          Email address
        </label>
        <Input
          id="newsletter-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          disabled={pending}
          aria-invalid={state.status === "error"}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email for private previews"
          className="h-11 flex-1 border-sand bg-alabaster px-4 text-sm text-obsidian placeholder:text-taupe focus-visible:ring-gold sm:h-[52px] sm:text-base"
        />
        <Button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="h-11 w-full bg-obsidian px-7 text-xs font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90 sm:h-[52px] sm:w-auto sm:text-sm"
        >
          {pending ? "Joining..." : "Subscribe"}
          <ArrowRight className="ml-2 size-4" aria-hidden="true" />
        </Button>
      </div>

      {state.status === "success" ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-emerald"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          {state.message}
        </p>
      ) : null}

      {state.status === "error" ? (
        <p
          role="alert"
          aria-live="assertive"
          className="mt-3 text-sm font-medium text-burgundy"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
