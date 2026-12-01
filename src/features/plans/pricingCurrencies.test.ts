import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.resetModules();
  vi.doUnmock('../countries/supportedCountries');
});

describe('PRICING_CURRENCIES', () => {
  it('today is just EUR (Germany)', async () => {
    vi.doMock('../countries/supportedCountries', () => ({
      SUPPORTED_COUNTRIES: [{ code: 'DE', label: 'Germany', currency: 'EUR' }],
    }));
    const { PRICING_CURRENCIES } = await import('./pricingCurrencies');
    expect(PRICING_CURRENCIES).toEqual(['EUR']);
  });

  it('dedupes when two countries share a currency', async () => {
    vi.doMock('../countries/supportedCountries', () => ({
      SUPPORTED_COUNTRIES: [
        { code: 'DE', label: 'Germany', currency: 'EUR' },
        { code: 'FR', label: 'France', currency: 'eur' },
        { code: 'GB', label: 'United Kingdom', currency: 'GBP' },
      ],
    }));
    const { PRICING_CURRENCIES } = await import('./pricingCurrencies');
    expect(PRICING_CURRENCIES).toEqual(['EUR', 'GBP']);
  });
});
