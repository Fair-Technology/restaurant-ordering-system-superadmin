import { describe, expect, it } from 'vitest';
import { DEFAULT_COUNTRY_CODE, SUPPORTED_COUNTRIES, countryOptionLabel } from './supportedCountries';

describe('supportedCountries', () => {
  it('uses upper-case ISO alpha-2 codes', () => {
    for (const c of SUPPORTED_COUNTRIES) expect(c.code).toMatch(/^[A-Z]{2}$/);
  });
  it('uses upper-case ISO 4217 currency codes', () => {
    for (const c of SUPPORTED_COUNTRIES) expect(c.currency).toMatch(/^[A-Z]{3}$/);
  });
  it('includes the default country', () => {
    expect(SUPPORTED_COUNTRIES.some((c) => c.code === DEFAULT_COUNTRY_CODE)).toBe(true);
  });
  it('formats option labels as "Germany (DE)"', () => {
    expect(countryOptionLabel({ code: 'DE', label: 'Germany', currency: 'EUR' })).toBe('Germany (DE)');
  });
});
