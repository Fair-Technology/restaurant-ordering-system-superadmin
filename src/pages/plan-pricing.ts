import { formatCents, parseAmountToCents } from '../utils/money';

export interface PricingFormValues {
  monthly: string;
  yearly: string;
  monthlyPriceId: string;
  yearlyPriceId: string;
}

/** Whether any field of the row differs from its baseline. */
export function isPricingDirty(before: PricingFormValues, after: PricingFormValues): boolean {
  return JSON.stringify(before) !== JSON.stringify(after);
}

function money(raw: string, currency: string): string {
  const cents = parseAmountToCents(raw);
  if (cents === null) return raw;
  return new Intl.NumberFormat('en', { style: 'currency', currency }).format(Number(formatCents(cents)));
}

/**
 * Plain-words list of what saving one currency's pricing would change. Amounts are compared
 * through cents, so "9" and "9.00" read as unchanged. `hadExisting: false` means the currency
 * had no saved row, so a zero baseline is shown as "(not set)" rather than a real 0.00 price.
 */
export function summarizePricingChange(
  before: PricingFormValues,
  after: PricingFormValues,
  opts: { currency?: string; hadExisting?: boolean } = {},
): string[] {
  const { currency = 'EUR', hadExisting = true } = opts;
  const amount = (raw: string, isBaseline: boolean) => {
    if (isBaseline && !hadExisting && (parseAmountToCents(raw) ?? 0) === 0) return '(not set)';
    return money(raw, currency);
  };
  const lines: string[] = [];
  const amountLine = (label: string, b: string, a: string) => {
    if (parseAmountToCents(b) !== parseAmountToCents(a)) {
      lines.push(`${label}: ${amount(b, true)} → ${amount(a, false)}`);
    }
  };
  amountLine('Monthly price', before.monthly, after.monthly);
  amountLine('Yearly price', before.yearly, after.yearly);
  const idLine = (label: string, b: string, a: string) => {
    if (b.trim() !== a.trim()) lines.push(`${label}: ${b.trim() || '(none)'} → ${a.trim() || '(none)'}`);
  };
  idLine('Stripe price ID (monthly)', before.monthlyPriceId, after.monthlyPriceId);
  idLine('Stripe price ID (yearly)', before.yearlyPriceId, after.yearlyPriceId);
  return lines;
}
