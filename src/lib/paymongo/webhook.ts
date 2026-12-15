import crypto from "node:crypto";

export interface PayMongoSignatureVerificationResult {
  valid: boolean;
  timestamp?: number;
  reason?: string;
}

const DEFAULT_REPLAY_TOLERANCE_SECONDS = 300;

/**
 * Verifies the `Paymongo-Signature` header (`t=<ts>,te=<test>,li=<live>`)
 * using HMAC-SHA256 over `${t}.${rawBody}` with constant-time buffer comparison
 * and replay-window protection (`<= 300s`).
 */
export function verifyPayMongoWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
  webhookSecret: string;
  mode: "test" | "live";
  nowSeconds?: number;
  toleranceSeconds?: number;
}): PayMongoSignatureVerificationResult {
  const {
    rawBody,
    signatureHeader,
    webhookSecret,
    mode,
    nowSeconds = Math.floor(Date.now() / 1000),
    toleranceSeconds = DEFAULT_REPLAY_TOLERANCE_SECONDS,
  } = params;

  if (!signatureHeader || !webhookSecret) {
    return { valid: false, reason: "Missing signature header or webhook secret" };
  }

  const parts = new Map<string, string>();
  for (const segment of signatureHeader.split(",")) {
    const idx = segment.indexOf("=");
    if (idx > 0) {
      const key = segment.slice(0, idx).trim();
      const val = segment.slice(idx + 1).trim();
      parts.set(key, val);
    }
  }

  const timestampStr = parts.get("t");
  const expectedSig = mode === "live" ? parts.get("li") : parts.get("te");

  if (!timestampStr || !expectedSig) {
    return {
      valid: false,
      reason: `Missing timestamp or ${mode === "live" ? "live (li)" : "test (te)"} signature`,
    };
  }

  const timestamp = Number(timestampStr);
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) {
    return { valid: false, reason: "Malformed timestamp" };
  }

  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    return { valid: false, reason: "Webhook timestamp outside replay window" };
  }

  if (!/^[a-f0-9]{64}$/i.test(expectedSig)) {
    return { valid: false, reason: "Malformed HMAC signature digest" };
  }

  const signedPayload = `${timestampStr}.${rawBody}`;
  const computedHex = crypto
    .createHmac("sha256", webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");

  const expectedBuf = Buffer.from(expectedSig, "hex");
  const computedBuf = Buffer.from(computedHex, "hex");

  if (expectedBuf.length !== computedBuf.length) {
    return { valid: false, reason: "Signature length mismatch" };
  }

  const valid = crypto.timingSafeEqual(expectedBuf, computedBuf);
  return valid
    ? { valid: true, timestamp }
    : { valid: false, reason: "HMAC signature verification failed" };
}
