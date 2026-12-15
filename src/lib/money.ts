const PHP_CURRENCY_FORMATTER = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const PHP_WHOLE_FORMATTER = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * Formats an integer centavos amount into Philippine Pesos (e.g. 1250000 -> "₱12,500.00").
 */
export function formatPhpFromCentavos(
  centavos: number,
  options?: { trimZeroCentavos?: boolean }
): string {
  if (!Number.isSafeInteger(centavos)) {
    throw new RangeError(`Expected integer centavos, received: ${centavos}`);
  }

  const pesos = centavos / 100;
  if (options?.trimZeroCentavos && centavos % 100 === 0) {
    return PHP_WHOLE_FORMATTER.format(pesos);
  }

  return PHP_CURRENCY_FORMATTER.format(pesos);
}

/**
 * Extracts the 12% VAT-inclusive component from a gross PHP centavos total.
 * Formula: vat = round(gross * 12 / 112).
 */
export function computeIncludedVatCentavos(grossCentavos: number): number {
  if (!Number.isSafeInteger(grossCentavos) || grossCentavos < 0) {
    throw new RangeError(
      `Expected non-negative integer centavos, received: ${grossCentavos}`
    );
  }

  return Math.round((grossCentavos * 12) / 112);
}
