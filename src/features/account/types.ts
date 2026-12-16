import {
  SHIPPING_ZONE_CODES,
  type ShippingZoneCode,
} from "@/features/catalog/schemas";

export interface SavedCustomerAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  streetLine1: string;
  streetLine2: string;
  barangay: string;
  cityMunicipality: string;
  province: string;
  region: string;
  postalCode: string;
  isDefault: boolean;
}

export const SHIPPING_REGION_LABELS: Record<ShippingZoneCode, string> = {
  METRO_MANILA: "Metro Manila (NCR)",
  LUZON: "Provincial Luzon",
  VISAYAS: "Visayas",
  MINDANAO: "Mindanao",
};

export function normalizeShippingZoneCode(
  value: string | null | undefined,
  fallback: ShippingZoneCode = "METRO_MANILA"
): ShippingZoneCode {
  if (!value) return fallback;
  const upper = value.trim().toUpperCase();
  if ((SHIPPING_ZONE_CODES as readonly string[]).includes(upper)) {
    return upper as ShippingZoneCode;
  }
  if (upper.includes("MANILA") || upper === "NCR") return "METRO_MANILA";
  if (upper.includes("LUZON")) return "LUZON";
  if (upper.includes("VISAYAS")) return "VISAYAS";
  if (upper.includes("MINDANAO")) return "MINDANAO";
  return fallback;
}

export function formatRegionDisplay(region: string): string {
  const normalized = normalizeShippingZoneCode(region, "METRO_MANILA");
  if ((SHIPPING_ZONE_CODES as readonly string[]).includes(region.toUpperCase())) {
    return SHIPPING_REGION_LABELS[normalized];
  }
  return region || SHIPPING_REGION_LABELS.METRO_MANILA;
}

export function mapCustomerAddressRow(
  row: Record<string, unknown>
): SavedCustomerAddress {
  return {
    id: String(row.id),
    label: String(row.label ?? "Home"),
    recipientName: String(row.recipient_name ?? ""),
    phone: String(row.phone ?? ""),
    streetLine1: String(row.street_line1 ?? ""),
    streetLine2: row.street_line2 ? String(row.street_line2) : "",
    barangay: String(row.barangay ?? ""),
    cityMunicipality: String(row.city_municipality ?? ""),
    province: String(row.province ?? ""),
    region: String(row.region ?? "METRO_MANILA"),
    postalCode: String(row.postal_code ?? ""),
    isDefault: Boolean(row.is_default),
  };
}
