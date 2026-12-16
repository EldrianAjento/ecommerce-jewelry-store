import "server-only";
import { getServerEnv } from "@/lib/env.server";
import { getClientEnv } from "@/lib/env";
import {
  getEligiblePayMongoChannels,
  type PayMongoChannel,
} from "@/features/checkout/pricing";

export interface PayMongoCheckoutLineItem {
  name: string;
  description?: string;
  amount: number; // integer centavos
  currency: "PHP";
  quantity: number;
  images?: string[];
}

export interface CreatePayMongoCheckoutSessionParams {
  orderNumber: string;
  orderId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  lineItems: PayMongoCheckoutLineItem[];
  totalCentavos: number;
  guestLookupToken?: string;
  preferredMethod?: PayMongoChannel;
  idempotencyKey?: string;
}

export interface PayMongoCheckoutSessionResult {
  checkoutSessionId: string;
  checkoutUrl: string;
  paymentIntentId: string | null;
}

const PAYMONGO_API_BASE = "https://api.paymongo.com/v1";
const PAYMONGO_FETCH_TIMEOUT_MS = 15_000;

export async function createPayMongoCheckoutSession(
  params: CreatePayMongoCheckoutSessionParams
): Promise<PayMongoCheckoutSessionResult> {
  const { PAYMONGO_SECRET_KEY } = getServerEnv();
  const { NEXT_PUBLIC_APP_URL } = getClientEnv();

  if (!PAYMONGO_SECRET_KEY) {
    throw new Error("Payment gateway credentials are not configured.");
  }

  const eligibleMethods = getEligiblePayMongoChannels(params.totalCentavos)
    .filter((c) => c.eligible)
    .map((c) => c.id);

  if (eligibleMethods.length === 0) {
    throw new Error(
      "Order total is outside the supported PayMongo settlement range. Please contact KASÉRA concierge."
    );
  }

  const paymentMethodTypes =
    params.preferredMethod && eligibleMethods.includes(params.preferredMethod)
      ? [
          params.preferredMethod,
          ...eligibleMethods.filter((m) => m !== params.preferredMethod),
        ]
      : eligibleMethods;

  const tokenQuery = params.guestLookupToken
    ? `&token=${encodeURIComponent(params.guestLookupToken)}`
    : "";

  const payload = {
    data: {
      attributes: {
        billing: {
          name: params.customerName,
          email: params.customerEmail,
          phone: params.customerPhone,
        },
        send_email_receipt: true,
        show_description: true,
        show_line_items: true,
        description: `KASÉRA — Fine Jewelry Order ${params.orderNumber}`,
        reference_number: params.orderNumber,
        line_items: params.lineItems,
        payment_method_types: paymentMethodTypes,
        success_url: `${NEXT_PUBLIC_APP_URL}/checkout/success?order=${encodeURIComponent(params.orderNumber)}${tokenQuery}`,
        cancel_url: `${NEXT_PUBLIC_APP_URL}/checkout/cancel?order=${encodeURIComponent(params.orderNumber)}`,
        metadata: {
          order_id: params.orderId,
          order_number: params.orderNumber,
        },
      },
    },
  };

  const authHeader = Buffer.from(`${PAYMONGO_SECRET_KEY}:`).toString("base64");
  const requestHeaders: Record<string, string> = {
    Authorization: `Basic ${authHeader}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (params.idempotencyKey) {
    requestHeaders["Idempotency-Key"] = params.idempotencyKey;
  }

  const response = await fetch(`${PAYMONGO_API_BASE}/checkout_sessions`, {
    method: "POST",
    headers: requestHeaders,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(PAYMONGO_FETCH_TIMEOUT_MS),
    cache: "no-store",
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "Unknown PayMongo error");
    console.error("[PayMongo Checkout] Upstream error:", {
      status: response.status,
      orderNumber: params.orderNumber,
      body: errText.slice(0, 300),
    });
    throw new Error(
      "Unable to initialize PayMongo checkout session. Please try again shortly."
    );
  }

  const json = (await response.json()) as {
    data?: {
      id?: string;
      attributes?: {
        checkout_url?: string;
        payment_intent?: { id?: string } | null;
      };
    };
  };

  const checkoutSessionId = json.data?.id;
  const checkoutUrl = json.data?.attributes?.checkout_url;

  if (!checkoutSessionId || !checkoutUrl) {
    throw new Error("Payment gateway returned an incomplete checkout session.");
  }

  return {
    checkoutSessionId,
    checkoutUrl,
    paymentIntentId: json.data?.attributes?.payment_intent?.id ?? null,
  };
}
