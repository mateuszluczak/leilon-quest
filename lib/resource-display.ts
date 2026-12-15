const tenths = new Intl.NumberFormat("en", { maximumFractionDigits: 1, useGrouping: false });

export function formatAmount(value: number, signed = false): string {
  const magnitude = tenths.format(Math.abs(value));
  if (magnitude === "0") return "0";
  return (value < 0 ? "−" : signed ? "+" : "") + magnitude;
}

// The unrounded audit text is also the data source for the Economy chart.
export function displayRecord({ type, description }: { type: string; description: string }): string {
  if (type !== "time_advance") return description;
  return description.replace(/[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?(?= (?:gold|materials|food)\b)/gi,
    value => formatAmount(Number(value), true));
}
