export const PHILIPPINE_TIMEZONE = "Asia/Manila";
export const PHILIPPINE_UTC_OFFSET = "UTC+08:00";

function toValidDate(input: Date | string | number): Date | null {
  const date = input instanceof Date ? input : new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Formats a date/time strictly in Philippine Time (Asia/Manila, UTC+08:00)
 * using 12-hour format with AM/PM, independent of browser or server OS timezone.
 */
export function formatPhilippineDateTime(
  input: Date | string | number,
  options?: { includeOffset?: boolean; includeWeekday?: boolean }
): string {
  const date = toValidDate(input);
  if (!date) {
    return "—";
  }

  const formatted = new Intl.DateTimeFormat("en-PH", {
    timeZone: PHILIPPINE_TIMEZONE,
    weekday: options?.includeWeekday ? "long" : undefined,
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

  if (options?.includeOffset === false) {
    return `${formatted} PHT`;
  }

  return `${formatted} (Philippine Time, ${PHILIPPINE_UTC_OFFSET})`;
}

/**
 * Formats a calendar date strictly in Philippine Time (Asia/Manila).
 */
export function formatPhilippineDate(input: Date | string | number): string {
  const date = toValidDate(input);
  if (!date) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-PH", {
    timeZone: PHILIPPINE_TIMEZONE,
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

/**
 * Formats a 12-hour AM/PM time strictly in Philippine Time (Asia/Manila).
 */
export function formatPhilippineTime(input: Date | string | number): string {
  const date = toValidDate(input);
  if (!date) {
    return "—";
  }

  const formatted = new Intl.DateTimeFormat("en-PH", {
    timeZone: PHILIPPINE_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

  return `${formatted} PHT`;
}

/**
 * Returns the 4-digit year in Philippine Time (Asia/Manila).
 */
export function getPhilippineYear(now: Date = new Date()): number {
  const yearStr = new Intl.DateTimeFormat("en-US", {
    timeZone: PHILIPPINE_TIMEZONE,
    year: "numeric",
  }).format(now);
  return Number.parseInt(yearStr, 10);
}

export interface BusinessHoursStatus {
  isOpen: boolean;
  label: string;
}

/**
 * Determines whether KASÉRA concierge is currently open based strictly on
 * Philippine Time (Asia/Manila, UTC+08:00):
 * Monday – Friday: 10:00 AM – 8:00 PM
 * Saturday – Sunday: Closed
 */
export function getPhilippineBusinessHoursStatus(
  now: Date = new Date()
): BusinessHoursStatus {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PHILIPPINE_TIMEZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const rawHour = Number.parseInt(
    parts.find((p) => p.type === "hour")?.value ?? "0",
    10
  );
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number.parseInt(
    parts.find((p) => p.type === "minute")?.value ?? "0",
    10
  );

  const isWeekday =
    weekday === "Mon" ||
    weekday === "Tue" ||
    weekday === "Wed" ||
    weekday === "Thu" ||
    weekday === "Fri";

  const minutesSinceMidnight = hour * 60 + minute;
  const openMinutes = 10 * 60; // 10:00 AM PHT
  const closeMinutes = 20 * 60; // 8:00 PM PHT

  if (isWeekday && minutesSinceMidnight >= openMinutes && minutesSinceMidnight < closeMinutes) {
    return {
      isOpen: true,
      label: "Open now (Philippine Time)",
    };
  }

  return {
    isOpen: false,
    label: "Closed now · Open Mon–Fri, 10:00 AM – 8:00 PM PHT",
  };
}
