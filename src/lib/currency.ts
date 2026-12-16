export function formatMinorUnits(minorUnits: number, currencyCode: string): string {
  const code = currencyCode.toUpperCase();
  const locale = code === "INR" ? "en-IN" : code === "EUR" ? "de-DE" : "en-US";
  const major = minorUnits / 100;
  const hasFraction = minorUnits % 100 !== 0;

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: code,
    minimumFractionDigits: code === "INR" && !hasFraction ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(major);
}

export function majorToMinorUnits(majorAmount: number): number {
  if (!Number.isFinite(majorAmount) || majorAmount <= 0) return 0;
  return Math.round(majorAmount * 100);
}

export function minorToMajorUnits(minorUnits: number): number {
  return minorUnits / 100;
}
