/**
 * FX — minimal multi-currency for the Settle screen.
 *
 * Phase 1: hardcoded mid-market rate. In production this would be a hourly
 * pull from open.er-api.com or wise.com — both have free CORS endpoints.
 * For demo purposes we want a number that's *stable* during the pitch, so
 * we ship one.
 *
 * Rate quoted as "1 AUD = X CNY". Last manual sync: 19 May 2026.
 */
export const FX_RATE_AUD_TO_CNY = 4.72;

export type Currency = "AUD" | "CNY";

const SYMBOL: Record<Currency, string> = {
  AUD: "A$",
  CNY: "¥",
};

/**
 * Format a cent amount in the requested currency.
 * `cents` is always the underlying AUD-cent ledger value (we keep AUD as
 * the canonical store currency to avoid drift). Conversion to CNY happens
 * at display time only.
 */
export function fmtIn(cents: number, currency: Currency): string {
  if (currency === "AUD") {
    return `${SYMBOL.AUD}${(cents / 100).toFixed(2)}`;
  }
  // CNY rounding: nearest 0.01 yuan (jiao precision)
  const yuan = (cents / 100) * FX_RATE_AUD_TO_CNY;
  return `${SYMBOL.CNY}${yuan.toFixed(2)}`;
}

/**
 * Default to AUD unless the person's name suggests a Chinese context.
 * Heuristic only — user can always toggle.
 */
export function defaultCurrencyFor(name: string): Currency {
  // Treat single-byte ASCII names as AUD, anything containing CJK as CNY.
  const hasCJK = /[一-鿿]/.test(name);
  return hasCJK ? "CNY" : "AUD";
}
