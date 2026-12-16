import { PHILIPPINE_TIMEZONE, PHILIPPINE_UTC_OFFSET } from "@/lib/datetime";

export const KASERA_CONTACT = {
  brandName: "KASÉRA — Fine Jewelry",
  address:
    "Purok 4, Barangay San Roque, Mercedes, Camarines Norte, Philippines",
  phoneDisplay: "+63 936 920 9862",
  phoneHref: "tel:+639369209862",
  email: "dreeikazehaya@gmail.com",
  emailHref: "mailto:dreeikazehaya@gmail.com",
  businessHours: {
    weekdays: {
      days: "Monday – Friday",
      hours: "10:00 AM – 8:00 PM",
    },
    weekend: {
      days: "Saturday – Sunday",
      hours: "Closed",
    },
    timeZone: PHILIPPINE_TIMEZONE,
    utcOffset: PHILIPPINE_UTC_OFFSET,
    timeZoneDisplay: `Philippine Time (${PHILIPPINE_TIMEZONE}, ${PHILIPPINE_UTC_OFFSET})`,
    shortSchedule:
      "Monday – Friday: 10:00 AM – 8:00 PM · Saturday – Sunday: Closed (Philippine Time)",
  },
} as const;
