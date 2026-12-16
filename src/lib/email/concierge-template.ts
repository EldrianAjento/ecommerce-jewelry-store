import { KASERA_CONTACT } from "@/lib/contact";
import { formatPhilippineDateTime } from "@/lib/datetime";

export interface ConciergeInquiryEmailInput {
  fullName: string;
  email: string;
  phone?: string;
  category?: string;
  subject: string;
  message: string;
  submittedAt: Date;
}

export interface BuiltConciergeInquiryEmail {
  subject: string;
  replyTo: string;
  submittedAtFormatted: string;
  html: string;
  text: string;
}

/**
 * Strips CR/LF/control characters and collapses whitespace to prevent email
 * header injection on single-line fields (name, subject, phone, email).
 */
export function sanitizeSingleLineText(value: string): string {
  return value
    .replace(/[\u0000-\u001F\u007F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalizes line breaks and removes dangerous control characters while
 * preserving paragraph line breaks inside the customer's inquiry message.
 */
export function sanitizeMultilineText(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

/**
 * Escapes HTML entities to prevent markup or script injection inside HTML emails.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Builds the luxury-branded HTML and plain-text notification email for a new
 * KASÉRA Concierge Inquiry using Philippine Time (Asia/Manila, UTC+08:00).
 */
export function buildConciergeInquiryEmail(
  input: ConciergeInquiryEmailInput
): BuiltConciergeInquiryEmail {
  const fullName = sanitizeSingleLineText(input.fullName);
  const email = sanitizeSingleLineText(input.email).toLowerCase();
  const phone = sanitizeSingleLineText(input.phone ?? "");
  const category = sanitizeSingleLineText(input.category ?? "");
  const inquirySubject = sanitizeSingleLineText(input.subject);
  const message = sanitizeMultilineText(input.message);
  const submittedAtFormatted = formatPhilippineDateTime(input.submittedAt, {
    includeWeekday: true,
    includeOffset: true,
  });

  const emailSubject = `New KASÉRA Concierge Inquiry – ${fullName}`;

  const escapedName = escapeHtml(fullName);
  const escapedEmail = escapeHtml(email);
  const escapedPhone = phone ? escapeHtml(phone) : "Not provided";
  const escapedCategory = category ? escapeHtml(category) : "";
  const escapedSubject = escapeHtml(inquirySubject);
  const escapedSubmittedAt = escapeHtml(submittedAtFormatted);
  const escapedMessageHtml = escapeHtml(message).replace(/\n/g, "<br />");

  const phoneRowHtml = `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#77736D;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;width:160px;vertical-align:top;">
        Phone Number
      </td>
      <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#24221F;font-size:14px;vertical-align:top;">
        ${
          phone
            ? `<a href="tel:${escapeHtml(phone.replace(/[^\d+]/g, ""))}" style="color:#24221F;text-decoration:none;">${escapedPhone}</a>`
            : `<span style="color:#77736D;">Not provided</span>`
        }
      </td>
    </tr>`;

  const categoryRowHtml = escapedCategory
    ? `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#77736D;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;width:160px;vertical-align:top;">
        Category
      </td>
      <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#24221F;font-size:14px;vertical-align:top;">
        ${escapedCategory}
      </td>
    </tr>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1.0" />
    <title>${escapeHtml(emailSubject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#FAF8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#24221F;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#FAF8F4;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;background-color:#FFFDF9;border:1px solid #E5DCCD;border-radius:6px;overflow:hidden;">
            <tr>
              <td style="background-color:#F0E9DE;padding:28px 32px;border-bottom:2px solid #B69A63;text-align:center;">
                <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;letter-spacing:0.18em;color:#24221F;font-weight:500;">
                  KASÉRA
                </p>
                <p style="margin:6px 0 0;font-size:11px;letter-spacing:0.24em;text-transform:uppercase;color:#77736D;">
                  Fine Jewelry &middot; Client Concierge Notification
                </p>
              </td>
            </tr>

            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#937743;font-weight:600;">
                  New Client Inquiry
                </p>
                <h1 style="margin:0 0 18px;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:500;color:#24221F;line-height:1.3;">
                  Inquiry from ${escapedName}
                </h1>
                <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#77736D;">
                  A visitor has submitted a Concierge Inquiry on the KASÉRA — Fine Jewelry website. You can reply directly to this email to respond to the client.
                </p>

                <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-top:1px solid #E5DCCD;">
                  <tr>
                    <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#77736D;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;width:160px;vertical-align:top;">
                      Customer Name
                    </td>
                    <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#24221F;font-size:14px;font-weight:600;vertical-align:top;">
                      ${escapedName}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#77736D;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;width:160px;vertical-align:top;">
                      Email Address
                    </td>
                    <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#24221F;font-size:14px;vertical-align:top;">
                      <a href="mailto:${escapedEmail}" style="color:#937743;text-decoration:underline;">${escapedEmail}</a>
                    </td>
                  </tr>
                  ${phoneRowHtml}
                  ${categoryRowHtml}
                  <tr>
                    <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#77736D;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;width:160px;vertical-align:top;">
                      Subject
                    </td>
                    <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#24221F;font-size:14px;font-weight:500;vertical-align:top;">
                      ${escapedSubject}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#77736D;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;width:160px;vertical-align:top;">
                      Submitted
                    </td>
                    <td style="padding:10px 0;border-bottom:1px solid #E5DCCD;color:#24221F;font-size:14px;vertical-align:top;">
                      ${escapedSubmittedAt}
                    </td>
                  </tr>
                </table>

                <div style="margin-top:24px;padding:20px;background-color:#FAF8F4;border:1px solid #E5DCCD;border-left:3px solid #B69A63;border-radius:4px;">
                  <p style="margin:0 0 10px;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#77736D;font-weight:600;">
                    Inquiry Message
                  </p>
                  <p style="margin:0;font-size:14px;line-height:1.7;color:#24221F;">
                    ${escapedMessageHtml}
                  </p>
                </div>
              </td>
            </tr>

            <tr>
              <td style="background-color:#F0E9DE;padding:20px 32px;border-top:1px solid #E5DCCD;text-align:center;">
                <p style="margin:0;font-size:12px;color:#24221F;font-weight:500;">
                  ${escapeHtml(KASERA_CONTACT.brandName)}
                </p>
                <p style="margin:4px 0 0;font-size:12px;color:#77736D;">
                  ${escapeHtml(KASERA_CONTACT.address)} &middot; ${escapeHtml(KASERA_CONTACT.phoneDisplay)}
                </p>
                <p style="margin:4px 0 0;font-size:11px;color:#77736D;">
                  ${escapeHtml(KASERA_CONTACT.businessHours.weekdays.days)}: ${escapeHtml(KASERA_CONTACT.businessHours.weekdays.hours)} &middot; ${escapeHtml(KASERA_CONTACT.businessHours.weekend.days)}: ${escapeHtml(KASERA_CONTACT.businessHours.weekend.hours)} (Philippine Time)
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const textLines = [
    "KASÉRA — Fine Jewelry | New Concierge Inquiry",
    "============================================================",
    `Customer Name: ${fullName}`,
    `Email Address: ${email}`,
    `Phone Number:  ${phone || "Not provided"}`,
    ...(category ? [`Category:      ${category}`] : []),
    `Subject:       ${inquirySubject}`,
    `Submitted:     ${submittedAtFormatted}`,
    "",
    "Message:",
    "------------------------------------------------------------",
    message,
    "------------------------------------------------------------",
    "",
    `Reply directly to this email to respond to ${fullName} (${email}).`,
    `${KASERA_CONTACT.brandName} · ${KASERA_CONTACT.address}`,
  ];

  return {
    subject: emailSubject,
    replyTo: email,
    submittedAtFormatted,
    html,
    text: textLines.join("\n"),
  };
}
