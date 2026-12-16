import { z } from "zod";

export const newsletterSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export const CONCIERGE_INQUIRY_CATEGORIES = [
  "General Inquiry",
  "Ring Sizing & Fitting",
  "Bridal & Bespoke Appointment",
  "Virtual Try-On Assistance",
  "Order & Delivery Support",
  "Returns & Jewelry Care",
] as const;

export type ConciergeInquiryCategory =
  (typeof CONCIERGE_INQUIRY_CATEGORIES)[number];

export const contactFormSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Please enter your full name.")
    .max(100, "Name must be 100 characters or fewer."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(254, "Email address is too long."),
  phone: z
    .string()
    .trim()
    .max(25, "Phone number is too long.")
    .refine(
      (val) => {
        if (val === "") return true;
        const digitsOnly = val.replace(/\D/g, "");
        return /^[+\d\s().-]+$/.test(val) && digitsOnly.length >= 7 && digitsOnly.length <= 15;
      },
      "Please enter a valid phone number (e.g., +63 936 920 9862)."
    )
    .optional()
    .default(""),
  category: z
    .union([z.literal(""), z.enum(CONCIERGE_INQUIRY_CATEGORIES)])
    .optional()
    .default(""),
  subject: z
    .string()
    .trim()
    .min(3, "Please enter an inquiry subject.")
    .max(120, "Subject must be 120 characters or fewer."),
  message: z
    .string()
    .trim()
    .min(10, "Please share at least 10 characters so our concierge can assist.")
    .max(2000, "Message must be 2,000 characters or fewer."),
});

export const conciergeInquiryRequestSchema = contactFormSchema.extend({
  website: z.string().max(200).optional().default(""),
  formLoadedAt: z.number().int().positive().optional(),
});

export const couponCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Enter a discount code.")
    .max(32)
    .transform((v) => v.toUpperCase()),
  subtotalCentavos: z.number().int().nonnegative(),
});

export const phAddressSchema = z.object({
  recipientName: z.string().trim().min(2, "Recipient name is required.").max(120),
  email: z.string().trim().email("Valid email is required for order updates."),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s()-]+/g, ""))
    .refine(
      (v) => /^(\+63|0)9\d{9}$/.test(v),
      "Enter a valid Philippine mobile number (e.g., +63 917 123 4567 or 09171234567)."
    ),
  streetLine1: z.string().trim().min(4, "Street address is required.").max(180),
  streetLine2: z.string().trim().max(180).optional().default(""),
  barangay: z.string().trim().min(2, "Barangay is required.").max(100),
  cityMunicipality: z.string().trim().min(2, "City or municipality is required.").max(100),
  province: z.string().trim().min(2, "Province is required.").max(100),
  region: z.string().trim().min(2, "Region is required.").max(80),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Enter a valid 4-digit Philippine postal code."),
  customerNotes: z.string().trim().max(500).optional().default(""),
});

export const SHIPPING_ZONE_CODES = [
  "METRO_MANILA",
  "LUZON",
  "VISAYAS",
  "MINDANAO",
] as const;

export type ShippingZoneCode = (typeof SHIPPING_ZONE_CODES)[number];

export const savedAddressSchema = phAddressSchema
  .omit({ email: true, customerNotes: true })
  .extend({
    label: z
      .string()
      .trim()
      .min(2, "Address label is required (e.g., Home or Office).")
      .max(40, "Address label must be 40 characters or fewer.")
      .default("Home"),
    region: z.enum(SHIPPING_ZONE_CODES, {
      message: "Select a valid Philippine shipping region.",
    }),
    isDefault: z.boolean().optional().default(false),
  });

export const savedAddressIdSchema = z.object({
  addressId: z.string().uuid("Invalid saved address identifier."),
});

export const checkoutRequestSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1, "Your shopping bag is empty.")
    .refine(
      (items) => new Set(items.map((i) => i.variantId)).size === items.length,
      "Duplicate variants in shopping bag must be combined before checkout."
    ),
  shippingZoneCode: z.enum(["METRO_MANILA", "LUZON", "VISAYAS", "MINDANAO"]),
  shippingMethod: z.string().trim().min(2).max(100),
  address: phAddressSchema,
  couponCode: z.string().trim().max(32).optional().nullable(),
  idempotencyKey: z.string().trim().min(16).max(128),
});

export const reviewSubmissionSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(3, "Add a short headline.").max(120),
  body: z.string().trim().min(15, "Share at least 15 characters.").max(1500),
});

export const loginCredentialsSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password.").max(128),
});

export const authCredentialsSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters.")
    .max(128),
});

export const registerSchema = authCredentialsSchema.extend({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(120),
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export const passwordUpdateSchema = z
  .object({
    password: z
      .string()
      .min(10, "New password must be at least 10 characters.")
      .max(128),
    confirmPassword: z.string().min(1, "Please confirm your new password.").max(128),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(120),
  phone: z
    .string()
    .trim()
    .transform((v) => (v === "" ? "" : v.replace(/[\s()-]+/g, "")))
    .refine(
      (v) => v === "" || /^(\+63|0)9\d{9}$/.test(v),
      "Enter a valid Philippine mobile number (e.g., +63 917 123 4567 or 09171234567)."
    )
    .optional()
    .default(""),
});

export const adminProductSchema = z.object({
  name: z.string().trim().min(3).max(160),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(160)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens only."),
  skuPrefix: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[A-Z0-9-]+$/, "SKU prefix must contain uppercase letters, numbers, and hyphens only."),
  categoryId: z.string().uuid(),
  jewelryType: z.enum(["earring", "necklace", "ring", "bracelet", "pendant", "watch", "other"]),
  shortDescription: z.string().trim().min(10).max(400),
  description: z.string().trim().min(20).max(4000),
  basePriceCentavos: z.number().int().min(100),
  materialSummary: z.string().trim().min(2).max(120),
  gemstoneSummary: z.string().trim().max(160).optional().default(""),
  weightGrams: z.number().positive().optional().nullable(),
  isBestseller: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isVtoEnabled: z.boolean().default(false),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
});

export const orderStatusUpdateSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum([
    "pending_payment",
    "paid",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
    "refunded",
  ]),
  courierName: z.string().trim().max(80).optional().nullable(),
  trackingNumber: z.string().trim().max(120).optional().nullable(),
});
