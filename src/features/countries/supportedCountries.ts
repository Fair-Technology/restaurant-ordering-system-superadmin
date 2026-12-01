/**
 * Countries a restaurant can be opened in. Mirrors rs-admin's
 * `src/features/shops/openedCountries.ts` (OPENED_COUNTRIES) — the two repos have no
 * shared package, so this list must be kept in sync by hand whenever a country is
 * added there. Each entry also carries the country's billing currency, which the plan
 * Pricing tab derives its currency list from. Do not grow this list independently of rs-admin's.
 */
export interface SupportedCountry {
  code: string; // ISO 3166-1 alpha-2, upper case
  label: string; // English name
  currency: string; // ISO 4217, upper case
}

export const SUPPORTED_COUNTRIES: readonly SupportedCountry[] = [
  { code: 'DE', label: 'Germany', currency: 'EUR' },
];

export const DEFAULT_COUNTRY_CODE = 'DE';

/** "Germany (DE)" */
export function countryOptionLabel(c: SupportedCountry): string {
  return `${c.label} (${c.code})`;
}
