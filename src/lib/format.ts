// Compact number formatting (8420 -> "8.4k").
export function compact(n: number): string {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
}

export function fullNumber(n: number): string {
  return new Intl.NumberFormat("en").format(n);
}
