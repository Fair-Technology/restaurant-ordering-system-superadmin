import { useCallback, useState } from 'react';

import { SUPPORTED_COUNTRIES } from '../countries/supportedCountries';

/** Currencies of the opened countries (deduped); a new country adds its currency here automatically. */
export const PRICING_CURRENCIES: readonly string[] = Array.from(
  new Set(SUPPORTED_COUNTRIES.map((c) => c.currency.toUpperCase())),
);

/** A set of currency codes a row reports into (dirty rows, open confirmations); returns a stable per-row setter. */
export function useCurrencySet() {
  const [set, setSet] = useState<Set<string>>(new Set());
  const report = useCallback((currency: string, on: boolean) => {
    setSet((prev) => {
      if (prev.has(currency) === on) return prev;
      const next = new Set(prev);
      if (on) next.add(currency);
      else next.delete(currency);
      return next;
    });
  }, []);
  return [set, report] as const;
}
