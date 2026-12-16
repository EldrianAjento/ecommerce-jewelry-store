export interface ResendSendEmailRequest {
  apiKey: string | undefined;
  from: string;
  to: string[];
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export type ResendSendEmailResult =
  | {
      ok: true;
      messageId: string;
    }
  | {
      ok: false;
      errorCode: "EMAIL_NOT_CONFIGURED" | "DELIVERY_FAILED";
      httpStatus: number;
      internalReason: string;
    };

const RESEND_EMAILS_ENDPOINT = "https://api.resend.com/emails";
const PLACEHOLDER_FROM_EMAILS = new Set([
  "concierge@example.ph",
  "noreply@example.com",
  "example@example.com",
]);

/**
 * Resolves a valid Resend `from` header value.
 * Uses the configured verified domain sender when provided, or falls back to
 * Resend's default onboarding sender (`onboarding@resend.dev`) until a custom
 * domain is verified in the Resend dashboard.
 */
export function resolveResendFromAddress(
  configuredFrom: string | undefined,
  brandName = "KASÉRA — Fine Jewelry"
): string {
  const trimmed = configuredFrom?.trim();
  if (!trimmed) {
    return `${brandName} <onboarding@resend.dev>`;
  }

  if (trimmed.includes("<") && trimmed.includes(">")) {
    const match = trimmed.match(/<([^>]+)>/);
    const extracted = match?.[1]?.trim().toLowerCase();
    if (!extracted || PLACEHOLDER_FROM_EMAILS.has(extracted)) {
      return `${brandName} <onboarding@resend.dev>`;
    }
    return trimmed;
  }

  if (PLACEHOLDER_FROM_EMAILS.has(trimmed.toLowerCase())) {
    return `${brandName} <onboarding@resend.dev>`;
  }

  return `${brandName} <${trimmed}>`;
}

/**
 * Sends a transactional email via the Resend REST API (`POST /emails`).
 * Fails closed when `apiKey` is absent or when Resend returns any non-2xx error.
 */
export async function sendResendEmail(
  request: ResendSendEmailRequest
): Promise<ResendSendEmailResult> {
  const apiKey = request.apiKey?.trim();
  if (!apiKey) {
    return {
      ok: false,
      errorCode: "EMAIL_NOT_CONFIGURED",
      httpStatus: 503,
      internalReason: "RESEND_API_KEY is not configured.",
    };
  }

  const fetchImpl = request.fetchImpl ?? fetch;
  const timeoutMs = request.timeoutMs ?? 10_000;
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const payload: Record<string, unknown> = {
      from: request.from,
      to: request.to,
      subject: request.subject,
      html: request.html,
      text: request.text,
    };

    if (request.replyTo) {
      payload.reply_to = [request.replyTo];
    }

    const response = await fetchImpl(RESEND_EMAILS_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        errorCode: "DELIVERY_FAILED",
        httpStatus: response.status,
        internalReason: `Resend API responded with HTTP ${response.status}.`,
      };
    }

    const data = (await response.json()) as { id?: unknown };
    const messageId = typeof data.id === "string" && data.id.length > 0 ? data.id : "";

    if (!messageId) {
      return {
        ok: false,
        errorCode: "DELIVERY_FAILED",
        httpStatus: 502,
        internalReason: "Resend API response did not include a message id.",
      };
    }

    return {
      ok: true,
      messageId,
    };
  } catch (error) {
    const reason =
      error instanceof Error && error.name === "AbortError"
        ? "Resend API request timed out."
        : "Network failure while contacting Resend API.";
    return {
      ok: false,
      errorCode: "DELIVERY_FAILED",
      httpStatus: 502,
      internalReason: reason,
    };
  } finally {
    clearTimeout(timeoutHandle);
  }
}
