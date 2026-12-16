import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  conciergeInquiryRequestSchema,
  contactFormSchema,
} from "@/features/catalog/schemas";
import { KASERA_CONTACT } from "@/lib/contact";
import {
  formatPhilippineDateTime,
  formatPhilippineTime,
  getPhilippineBusinessHoursStatus,
  getPhilippineYear,
} from "@/lib/datetime";
import {
  buildConciergeInquiryEmail,
  escapeHtml,
  sanitizeSingleLineText,
} from "@/lib/email/concierge-template";
import {
  resolveResendFromAddress,
  sendResendEmail,
} from "@/lib/email/resend-client";
import {
  checkRateLimit,
  extractClientIp,
  resetInMemoryRateLimits,
} from "@/lib/security/rate-limit";

describe("KASÉRA Contact Information & Philippine Timezone (Asia/Manila)", () => {
  it("exposes the exact KASÉRA address, clickable phone/email, and business hours", () => {
    assert.equal(
      KASERA_CONTACT.address,
      "Purok 4, Barangay San Roque, Mercedes, Camarines Norte, Philippines"
    );
    assert.equal(KASERA_CONTACT.phoneDisplay, "+63 936 920 9862");
    assert.equal(KASERA_CONTACT.phoneHref, "tel:+639369209862");
    assert.equal(KASERA_CONTACT.email, "dreeikazehaya@gmail.com");
    assert.equal(KASERA_CONTACT.emailHref, "mailto:dreeikazehaya@gmail.com");
    assert.equal(KASERA_CONTACT.businessHours.weekdays.days, "Monday – Friday");
    assert.equal(
      KASERA_CONTACT.businessHours.weekdays.hours,
      "10:00 AM – 8:00 PM"
    );
    assert.equal(
      KASERA_CONTACT.businessHours.weekend.days,
      "Saturday – Sunday"
    );
    assert.equal(KASERA_CONTACT.businessHours.weekend.hours, "Closed");
  });

  it("formats timestamps strictly in Philippine Time (UTC+08:00) using 12-hour AM/PM", () => {
    // 2026-12-16T18:30:00Z = December 17, 2026, 2:30 AM in Asia/Manila (UTC+08:00)
    const utcTimestamp = new Date("2026-12-16T18:30:00Z");
    const formatted = formatPhilippineDateTime(utcTimestamp);
    assert.match(formatted, /December 17, 2026/);
    assert.match(formatted, /2:30\s*AM/i);
    assert.match(formatted, /UTC\+08:00/);

    // 2026-12-31T16:30:00Z = January 1, 2027, 12:30 AM in Asia/Manila
    const newYearPht = new Date("2026-12-31T16:30:00Z");
    assert.equal(getPhilippineYear(newYearPht), 2027);
    assert.match(formatPhilippineTime(newYearPht), /12:30\s*AM\s*PHT/i);
  });

  it("evaluates Monday–Friday 10 AM–8 PM PHT open status and Saturday–Sunday closed", () => {
    // Wednesday Dec 16, 2026 06:00Z = 2:00 PM PHT -> Open
    assert.equal(
      getPhilippineBusinessHoursStatus(new Date("2026-12-16T06:00:00Z")).isOpen,
      true
    );
    // Wednesday Dec 16, 2026 12:30Z = 8:30 PM PHT -> Closed
    assert.equal(
      getPhilippineBusinessHoursStatus(new Date("2026-12-16T12:30:00Z")).isOpen,
      false
    );
    // Saturday Dec 19, 2026 04:00Z = 12:00 PM PHT -> Closed
    assert.equal(
      getPhilippineBusinessHoursStatus(new Date("2026-12-19T04:00:00Z")).isOpen,
      false
    );
    // Sunday Dec 20, 2026 07:00Z = 3:00 PM PHT -> Closed
    assert.equal(
      getPhilippineBusinessHoursStatus(new Date("2026-12-20T07:00:00Z")).isOpen,
      false
    );
  });
});

describe("Concierge Inquiry Validation & Email Template Sanitization", () => {
  it("validates valid inquiries with or without optional phone and category", () => {
    const minimal = contactFormSchema.safeParse({
      fullName: "Clara Santos",
      email: "clara@example.com",
      subject: "Ring sizing question",
      message: "Hello, I would like guidance on selecting a ring size for a solitaire.",
    });
    assert.equal(minimal.success, true);

    const full = conciergeInquiryRequestSchema.safeParse({
      fullName: "Kamil Reyes",
      email: "kamil@example.com",
      phone: "+63 936 920 9862",
      category: "Bridal & Bespoke Appointment",
      subject: "Private bridal consultation",
      message: "We would like to book a weekday appointment to view wedding bands.",
      website: "",
      formLoadedAt: Date.now() - 5000,
    });
    assert.equal(full.success, true);
  });

  it("rejects invalid emails, short messages, and malformed phone numbers", () => {
    assert.equal(
      contactFormSchema.safeParse({
        fullName: "A",
        email: "not-an-email",
        subject: "Hi",
        message: "Short",
      }).success,
      false
    );

    assert.equal(
      contactFormSchema.safeParse({
        fullName: "Clara Santos",
        email: "clara@example.com",
        phone: "invalid-phone<script>",
        subject: "Valid subject",
        message: "This message has enough characters to pass length checks.",
      }).success,
      false
    );
  });

  it("builds the KASÉRA notification email with sanitized headers, escaped HTML, and PHT timestamp", () => {
    const built = buildConciergeInquiryEmail({
      fullName: "Clara\r\nBcc: attacker@evil.test",
      email: "CLARA@Example.com",
      phone: "+63 936 920 9862",
      category: "Ring Sizing & Fitting",
      subject: "Size 6 <script>alert(1)</script>",
      message: "Line 1 & <img src=x onerror=alert(1)>\nLine 2",
      submittedAt: new Date("2026-12-16T04:45:00Z"), // 12:45 PM PHT
    });

    assert.equal(
      built.subject,
      "New KASÉRA Concierge Inquiry – Clara Bcc: attacker@evil.test"
    );
    assert.equal(built.subject.includes("\r"), false);
    assert.equal(built.subject.includes("\n"), false);
    assert.equal(built.replyTo, "clara@example.com");
    assert.match(built.submittedAtFormatted, /December 16, 2026/);
    assert.match(built.submittedAtFormatted, /12:45\s*PM/i);
    assert.equal(built.html.includes("<script>"), false);
    assert.equal(built.html.includes("<img src=x"), false);
    assert.match(built.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(built.html, /Line 1 &amp; &lt;img/);
    assert.match(built.html, /<br \/>Line 2/);
    assert.match(built.html, /\+63 936 920 9862/);
    assert.match(built.html, /Ring Sizing &amp; Fitting/);
    assert.match(built.text, /Customer Name:/);
    assert.match(built.text, /Submitted:/);
    assert.equal(sanitizeSingleLineText("a\r\nb\tc"), "a b c");
    assert.equal(escapeHtml(`"a' & <b/>`), `&quot;a&#39; &amp; &lt;b/&gt;`);
  });
});

describe("Concierge Rate Limiter & Resend Email Client", () => {
  it("enforces sliding-window IP rate limits and resets after window expiry", async () => {
    resetInMemoryRateLimits();
    const t0 = 1_700_000_000_000;

    for (let i = 0; i < 5; i += 1) {
      const res = await checkRateLimit({
        namespace: "test-contact",
        key: "203.177.12.34",
        limit: 5,
        windowMs: 60_000,
        nowMs: t0 + i * 1000,
      });
      assert.equal(res.allowed, true);
    }

    const blocked = await checkRateLimit({
      namespace: "test-contact",
      key: "203.177.12.34",
      limit: 5,
      windowMs: 60_000,
      nowMs: t0 + 10_000,
    });
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 45);

    const recovered = await checkRateLimit({
      namespace: "test-contact",
      key: "203.177.12.34",
      limit: 5,
      windowMs: 60_000,
      nowMs: t0 + 61_000,
    });
    assert.equal(recovered.allowed, true);

    const headers = new Headers({ "x-forwarded-for": "112.198.10.2, 10.0.0.1" });
    assert.equal(extractClientIp(headers), "112.198.10.2");
  });

  it("fails closed when RESEND_API_KEY is missing and delivers cleanly when Resend responds 200", async () => {
    assert.equal(
      resolveResendFromAddress(undefined),
      "KASÉRA — Fine Jewelry <onboarding@resend.dev>"
    );
    assert.equal(
      resolveResendFromAddress("concierge@example.ph"),
      "KASÉRA — Fine Jewelry <onboarding@resend.dev>"
    );
    assert.equal(
      resolveResendFromAddress("concierge@kasera.ph"),
      "KASÉRA — Fine Jewelry <concierge@kasera.ph>"
    );

    const unconfigured = await sendResendEmail({
      apiKey: "",
      from: "KASÉRA — Fine Jewelry <onboarding@resend.dev>",
      to: ["dreeikazehaya@gmail.com"],
      replyTo: "client@example.com",
      subject: "New KASÉRA Concierge Inquiry – Clara",
      html: "<p>Hello</p>",
      text: "Hello",
    });
    assert.equal(unconfigured.ok, false);
    if (!unconfigured.ok) {
      assert.equal(unconfigured.errorCode, "EMAIL_NOT_CONFIGURED");
      assert.equal(unconfigured.httpStatus, 503);
    }

    let capturedUrl = "";
    let capturedAuth = "";
    let capturedBody: Record<string, unknown> = {};

    const mockFetchOk: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      const hdrs = init?.headers as Record<string, string>;
      capturedAuth = hdrs.Authorization ?? "";
      capturedBody = JSON.parse(String(init?.body ?? "{}")) as Record<
        string,
        unknown
      >;
      return new Response(JSON.stringify({ id: "re_test_123456" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const delivered = await sendResendEmail({
      apiKey: "re_test_secret_key",
      from: "KASÉRA — Fine Jewelry <onboarding@resend.dev>",
      to: ["dreeikazehaya@gmail.com"],
      replyTo: "client@example.com",
      subject: "New KASÉRA Concierge Inquiry – Clara",
      html: "<p>Hello</p>",
      text: "Hello",
      fetchImpl: mockFetchOk,
    });

    assert.equal(delivered.ok, true);
    if (delivered.ok) {
      assert.equal(delivered.messageId, "re_test_123456");
    }
    assert.equal(capturedUrl, "https://api.resend.com/emails");
    assert.equal(capturedAuth, "Bearer re_test_secret_key");
    assert.deepEqual(capturedBody.to, ["dreeikazehaya@gmail.com"]);
    assert.deepEqual(capturedBody.reply_to, ["client@example.com"]);

    const mockFetchError: typeof fetch = async () =>
      new Response(JSON.stringify({ message: "Unauthorized" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });

    const failed = await sendResendEmail({
      apiKey: "re_bad_key",
      from: "KASÉRA — Fine Jewelry <onboarding@resend.dev>",
      to: ["dreeikazehaya@gmail.com"],
      subject: "Test",
      html: "<p>Test</p>",
      text: "Test",
      fetchImpl: mockFetchError,
    });
    assert.equal(failed.ok, false);
    if (!failed.ok) {
      assert.equal(failed.errorCode, "DELIVERY_FAILED");
      assert.equal(failed.httpStatus, 403);
    }
  });
});
