import { NextResponse } from "next/server";
import { conciergeInquiryRequestSchema } from "@/features/catalog/schemas";
import { KASERA_CONTACT } from "@/lib/contact";
import { sendConciergeInquiryNotification } from "@/lib/email/resend";
import { getServerEnv } from "@/lib/env.server";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";

const CONCIERGE_RATE_LIMIT = 5;
const CONCIERGE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MIN_FORM_DWELL_MS = 1500; // 1.5s basic automated-bot protection
const MAX_REQUEST_BYTES = 16 * 1024;

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid request format. Please submit the form again.",
        },
        { status: 415 }
      );
    }

    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const byteLength = Number.parseInt(contentLengthHeader, 10);
      if (Number.isFinite(byteLength) && byteLength > MAX_REQUEST_BYTES) {
        return NextResponse.json(
          {
            ok: false,
            error: "Your inquiry message exceeds the maximum allowed size.",
          },
          { status: 413 }
        );
      }
    }

    const env = getServerEnv();
    const clientIp = extractClientIp(request.headers);
    const rate = await checkRateLimit({
      namespace: "concierge-contact",
      key: clientIp,
      limit: CONCIERGE_RATE_LIMIT,
      windowMs: CONCIERGE_WINDOW_MS,
      upstashUrl: env.UPSTASH_REDIS_REST_URL,
      upstashToken: env.UPSTASH_REDIS_REST_TOKEN,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "You have sent several inquiries recently. Please wait a few minutes before submitting another message.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rate.retryAfterSeconds),
          },
        }
      );
    }

    let rawText: string;
    try {
      rawText = await request.text();
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid inquiry data received. Please review the form and try again.",
        },
        { status: 400 }
      );
    }

    if (Buffer.byteLength(rawText, "utf8") > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: "Your inquiry message exceeds the maximum allowed size.",
        },
        { status: 413 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid inquiry data received. Please review the form and try again.",
        },
        { status: 400 }
      );
    }

    const parsed = conciergeInquiryRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          ok: false,
          error:
            firstIssue?.message ??
            "Please check all required fields and try again.",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Honeypot check: bots often auto-fill hidden URL/website inputs.
    if (data.website.trim().length > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "Unable to process your submission. Please refresh and try again.",
        },
        { status: 400 }
      );
    }

    // Basic dwell-time spam check when the client sends form mount time.
    // Ignore negative deltas so users whose device clock runs ahead of server time are never falsely blocked.
    if (typeof data.formLoadedAt === "number") {
      const elapsedMs = Date.now() - data.formLoadedAt;
      if (elapsedMs >= 0 && elapsedMs < MIN_FORM_DWELL_MS) {
        return NextResponse.json(
          {
            ok: false,
            error: "Please take a moment to review your inquiry before sending.",
          },
          { status: 429 }
        );
      }
    }

    const submittedAt = new Date();
    const { delivery, submittedAtFormatted } =
      await sendConciergeInquiryNotification({
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        category: data.category,
        subject: data.subject,
        message: data.message,
        submittedAt,
      });

    if (!delivery.ok) {
      const status =
        delivery.errorCode === "EMAIL_NOT_CONFIGURED" ? 503 : 502;
      return NextResponse.json(
        {
          ok: false,
          error: `We could not deliver your concierge inquiry right now. Please try again shortly, or reach us directly at ${KASERA_CONTACT.phoneDisplay} or ${KASERA_CONTACT.email}.`,
        },
        { status }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message:
          "Thank you for contacting KASÉRA. Your inquiry has been received. Our concierge team will get back to you soon.",
        submittedAt: submittedAtFormatted,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[KASÉRA Concierge API] Unexpected error:", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      {
        ok: false,
        error: `We encountered an unexpected issue while sending your inquiry. Please try again, or contact us directly at ${KASERA_CONTACT.email}.`,
      },
      { status: 500 }
    );
  }
}
