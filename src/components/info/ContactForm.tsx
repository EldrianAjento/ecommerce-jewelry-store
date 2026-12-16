"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CONCIERGE_INQUIRY_CATEGORIES,
  contactFormSchema,
} from "@/features/catalog/schemas";

type SubmissionFeedback =
  | { status: "idle" }
  | { status: "success"; message: string; submittedAt?: string }
  | { status: "error"; message: string };

interface ContactApiResponse {
  ok?: boolean;
  message?: string;
  submittedAt?: string;
  error?: string;
}

const CONTACT_FIELD_IDS: Record<string, string> = {
  fullName: "contact-name",
  email: "contact-email",
  phone: "contact-phone",
  category: "contact-category",
  subject: "contact-subject",
  message: "contact-message",
};

export function ContactForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [invalidField, setInvalidField] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<SubmissionFeedback>({
    status: "idle",
  });

  const submittingRef = useRef(false);
  const formLoadedAtRef = useRef<number | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    formLoadedAtRef.current = Date.now();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    const formElement = event.currentTarget;
    const formData = new FormData(formElement);

    const payload = {
      fullName: String(formData.get("fullName") ?? ""),
      email: String(formData.get("email") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      category: String(formData.get("category") ?? ""),
      subject: String(formData.get("subject") ?? ""),
      message: String(formData.get("message") ?? ""),
    };

    const parsed = contactFormSchema.safeParse(payload);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const fieldKey = firstIssue?.path[0] ? String(firstIssue.path[0]) : null;
      setInvalidField(fieldKey);
      setFeedback({
        status: "error",
        message:
          firstIssue?.message ??
          "Please review all required fields and try again.",
      });
      if (fieldKey && CONTACT_FIELD_IDS[fieldKey]) {
        const el = document.getElementById(CONTACT_FIELD_IDS[fieldKey]);
        if (el instanceof HTMLElement) {
          el.focus();
        }
      }
      return;
    }

    setInvalidField(null);
    submittingRef.current = true;
    setIsSubmitting(true);
    setFeedback({ status: "idle" });

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...parsed.data,
          website: String(formData.get("website") ?? ""),
          formLoadedAt: formLoadedAtRef.current ?? undefined,
        }),
      });

      let data: ContactApiResponse = {};
      try {
        data = (await response.json()) as ContactApiResponse;
      } catch {
        data = {};
      }

      if (!response.ok || data.ok !== true) {
        setFeedback({
          status: "error",
          message:
            data.error ??
            "We could not send your inquiry right now. Please try again in a moment.",
        });
        requestAnimationFrame(() => feedbackRef.current?.focus());
        return;
      }

      formElement.reset();
      formLoadedAtRef.current = Date.now();
      setFeedback({
        status: "success",
        message:
          data.message ??
          "Thank you for contacting KASÉRA. Your inquiry has been received. Our concierge team will get back to you soon.",
        submittedAt: data.submittedAt,
      });
    } catch {
      setFeedback({
        status: "error",
        message:
          "Unable to connect right now. Please check your internet connection and try again.",
      });
      requestAnimationFrame(() => feedbackRef.current?.focus());
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5 rounded-md border border-sand bg-alabaster p-6 sm:p-8"
      >
        {/* Honeypot anti-spam trap (hidden from visual & assistive users) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
        >
          <label htmlFor="contact-website">Website</label>
          <input
            id="contact-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            defaultValue=""
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="contact-name">
              Full Name{" "}
              <span aria-hidden="true" className="text-gold-deep">
                *
              </span>
            </Label>
            <Input
              id="contact-name"
              name="fullName"
              required
              disabled={isSubmitting}
              autoComplete="name"
              aria-invalid={invalidField === "fullName"}
              onChange={() => {
                if (invalidField === "fullName") setInvalidField(null);
              }}
              placeholder="Clara Santos"
              className="border-sand bg-ivory aria-[invalid=true]:border-burgundy"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="contact-email">
              Email Address{" "}
              <span aria-hidden="true" className="text-gold-deep">
                *
              </span>
            </Label>
            <Input
              id="contact-email"
              name="email"
              type="email"
              required
              disabled={isSubmitting}
              autoComplete="email"
              aria-invalid={invalidField === "email"}
              onChange={() => {
                if (invalidField === "email") setInvalidField(null);
              }}
              placeholder="clara@example.ph"
              className="border-sand bg-ivory aria-[invalid=true]:border-burgundy"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="contact-phone">
              Phone Number{" "}
              <span className="font-normal text-taupe">(Optional)</span>
            </Label>
            <Input
              id="contact-phone"
              name="phone"
              type="tel"
              disabled={isSubmitting}
              autoComplete="tel"
              aria-invalid={invalidField === "phone"}
              onChange={() => {
                if (invalidField === "phone") setInvalidField(null);
              }}
              placeholder="+63 936 920 9862"
              className="border-sand bg-ivory aria-[invalid=true]:border-burgundy"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="contact-category">
              Inquiry Category{" "}
              <span className="font-normal text-taupe">(Optional)</span>
            </Label>
            <select
              id="contact-category"
              name="category"
              disabled={isSubmitting}
              defaultValue=""
              aria-invalid={invalidField === "category"}
              onChange={() => {
                if (invalidField === "category") setInvalidField(null);
              }}
              className="flex h-11 w-full rounded-md border border-sand bg-ivory px-3.5 py-2 text-sm text-obsidian transition-colors focus-visible:border-gold focus-visible:ring-2 focus-visible:ring-gold/30 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-burgundy sm:h-12 sm:text-[15px]"
            >
              <option value="">Select a topic...</option>
              {CONCIERGE_INQUIRY_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="contact-subject">
            Subject{" "}
            <span aria-hidden="true" className="text-gold-deep">
              *
            </span>
          </Label>
          <Input
            id="contact-subject"
            name="subject"
            required
            disabled={isSubmitting}
            aria-invalid={invalidField === "subject"}
            onChange={() => {
              if (invalidField === "subject") setInvalidField(null);
            }}
            placeholder="Ring sizing consultation or order inquiry"
            className="border-sand bg-ivory aria-[invalid=true]:border-burgundy"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="contact-message">
            Message{" "}
            <span aria-hidden="true" className="text-gold-deep">
              *
            </span>
          </Label>
          <Textarea
            id="contact-message"
            name="message"
            rows={5}
            required
            disabled={isSubmitting}
            aria-invalid={invalidField === "message"}
            onChange={() => {
              if (invalidField === "message") setInvalidField(null);
            }}
            placeholder="Share details of the piece or occasion you are inquiring about..."
            className="border-sand bg-ivory aria-[invalid=true]:border-burgundy"
          />
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="h-12 w-full bg-obsidian px-8 text-xs font-medium tracking-[0.15em] text-ivory uppercase hover:bg-obsidian/90 disabled:opacity-70 sm:w-auto sm:text-sm"
          >
            {isSubmitting ? (
              <>
                <Loader2
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
                Sending Inquiry...
              </>
            ) : (
              <>
                <Send className="mr-2 size-4" aria-hidden="true" />
                Send Concierge Inquiry
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Dedicated notification region placed cleanly below the form so it never overlaps controls */}
      {feedback.status === "success" ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-md border border-emerald/35 bg-emerald/5 p-5 sm:p-6"
        >
          <div className="flex items-start gap-3.5">
            <CheckCircle2
              className="mt-0.5 size-5 shrink-0 text-emerald"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-xs font-semibold tracking-[0.16em] text-emerald uppercase">
                Inquiry Received
              </p>
              <p className="text-sm leading-relaxed text-obsidian sm:text-base">
                {feedback.message}
              </p>
              {feedback.submittedAt ? (
                <p className="text-xs leading-relaxed text-taupe">
                  Submitted: {feedback.submittedAt}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {feedback.status === "error" ? (
        <div
          ref={feedbackRef}
          tabIndex={-1}
          role="alert"
          aria-live="assertive"
          className="rounded-md border border-burgundy/35 bg-burgundy/5 p-5 outline-none focus-visible:ring-2 focus-visible:ring-burgundy/50 sm:p-6"
        >
          <div className="flex items-start gap-3.5">
            <AlertCircle
              className="mt-0.5 size-5 shrink-0 text-burgundy"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs font-semibold tracking-[0.16em] text-burgundy uppercase">
                Unable to Send Inquiry
              </p>
              <p className="text-sm leading-relaxed text-obsidian sm:text-base">
                {feedback.message}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
