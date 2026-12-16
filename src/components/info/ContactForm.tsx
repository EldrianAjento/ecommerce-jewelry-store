"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { contactFormSchema } from "@/features/catalog/schemas";

export function ContactForm() {
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const parsed = contactFormSchema.safeParse({
      fullName: formData.get("fullName"),
      email: formData.get("email"),
      subject: formData.get("subject"),
      message: formData.get("message"),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please complete all fields.");
      return;
    }

    setError(null);
    setSubmitted(true);
    event.currentTarget.reset();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-md border border-sand bg-alabaster p-6 sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="contact-name">Full Name</Label>
          <Input
            id="contact-name"
            name="fullName"
            required
            placeholder="Clara Santos"
            className="border-sand bg-ivory"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact-email">Email Address</Label>
          <Input
            id="contact-email"
            name="email"
            type="email"
            required
            placeholder="clara@example.ph"
            className="border-sand bg-ivory"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="contact-subject">Subject</Label>
        <Input
          id="contact-subject"
          name="subject"
          required
          placeholder="Ring sizing consultation or order inquiry"
          className="border-sand bg-ivory"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="contact-message">Message</Label>
        <Textarea
          id="contact-message"
          name="message"
          rows={5}
          required
          placeholder="Share details of the piece or occasion you are inquiring about..."
          className="border-sand bg-ivory"
        />
      </div>

      {error ? (
        <p role="alert" className="text-xs font-medium text-burgundy">
          {error}
        </p>
      ) : null}

      {submitted ? (
        <p
          role="status"
          className="inline-flex items-center gap-2 text-xs font-medium text-emerald"
        >
          <CheckCircle2 className="size-4" aria-hidden="true" />
          Your inquiry has been received by our Makati concierge desk.
        </p>
      ) : null}

      <Button
        type="submit"
        className="h-11 w-full bg-obsidian px-7 text-xs font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90 sm:h-12 sm:w-auto sm:text-sm"
      >
        <Send className="mr-2 size-4" aria-hidden="true" />
        Send Concierge Inquiry
      </Button>
    </form>
  );
}
