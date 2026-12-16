import "server-only";
import { KASERA_CONTACT } from "@/lib/contact";
import { getServerEnv } from "@/lib/env.server";
import {
  buildConciergeInquiryEmail,
  type ConciergeInquiryEmailInput,
} from "@/lib/email/concierge-template";
import {
  resolveResendFromAddress,
  sendResendEmail,
  type ResendSendEmailResult,
} from "@/lib/email/resend-client";

export interface SendConciergeInquiryResult {
  delivery: ResendSendEmailResult;
  submittedAtFormatted: string;
}

/**
 * Server-only helper that builds and delivers a Concierge Inquiry email
 * notification via Resend to the configured `CONCIERGE_EMAIL` recipient.
 */
export async function sendConciergeInquiryNotification(
  input: ConciergeInquiryEmailInput
): Promise<SendConciergeInquiryResult> {
  const env = getServerEnv();
  const recipient = env.CONCIERGE_EMAIL ?? KASERA_CONTACT.email;
  const fromAddress = resolveResendFromAddress(env.EMAIL_FROM_ADDRESS);
  const built = buildConciergeInquiryEmail(input);

  const delivery = await sendResendEmail({
    apiKey: env.RESEND_API_KEY,
    from: fromAddress,
    to: [recipient],
    replyTo: built.replyTo,
    subject: built.subject,
    html: built.html,
    text: built.text,
  });

  if (!delivery.ok) {
    console.error("[KASÉRA Concierge Email] Delivery failed:", {
      errorCode: delivery.errorCode,
      httpStatus: delivery.httpStatus,
      reason: delivery.internalReason,
    });
  }

  return {
    delivery,
    submittedAtFormatted: built.submittedAtFormatted,
  };
}
