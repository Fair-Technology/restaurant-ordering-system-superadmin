import { describe, expect, it } from 'vitest';
import {
  FULFILMENT_MODES,
  buildTaxRateRows,
  formatBasisPoints,
  formatEffectiveFrom,
  isLocalMidnight,
  localMidnightUtcIso,
  percentToBasisPoints,
  timeZoneForCountry,
} from './tax-rates';

describe('percentToBasisPoints / formatBasisPoints', () => {
  it('converts common German VAT rates', () => {
    expect(percentToBasisPoints('19')).toBe(1900);
    expect(percentToBasisPoints('7')).toBe(700);
    expect(percentToBasisPoints('0')).toBe(0);
  });
  it('handles fractional percents and float error', () => {
    expect(percentToBasisPoints('7.5')).toBe(750);
    expect(percentToBasisPoints('5.55')).toBe(555);
  });
  it('formats basis points as a percentage', () => {
    expect(formatBasisPoints(1900)).toBe('19.00%');
    expect(formatBasisPoints(750)).toBe('7.50%');
  });
  it('does no range check client-side (the backend rejects outside 0..10000 and non-integers)', () => {
    expect(percentToBasisPoints('-5')).toBe(-500);
    expect(percentToBasisPoints('abc')).toBeNaN();
  });
});

// Note: Intl with an explicit `timeZone` ignores the process TZ, so none of these depend on it.
describe('buildTaxRateRows', () => {
  const base = { taxClassId: 'standard', pct: '19', startsOn: '2027-01-01', countryCode: 'DE' };

  it("'all' adds one row per fulfilment mode", () => {
    const rows = buildTaxRateRows({ ...base, mode: 'all' });
    expect(rows?.map((r) => r.fulfilmentMode)).toEqual(FULFILMENT_MODES);
    expect(rows?.every((r) => r.taxClassId === 'standard' && r.rateBasisPoints === 1900)).toBe(true);
  });

  it('a single mode adds one row', () => {
    expect(buildTaxRateRows({ ...base, mode: 'dine_in' })).toEqual([
      { taxClassId: 'standard', fulfilmentMode: 'dine_in', rateBasisPoints: 1900, effectiveFrom: '2026-12-31T23:00:00.000Z' },
    ]);
  });

  it('DE winter start is Berlin midnight (UTC+1)', () => {
    expect(buildTaxRateRows({ ...base, mode: 'delivery' })?.[0].effectiveFrom).toBe('2026-12-31T23:00:00.000Z');
  });

  it('DE summer start is Berlin midnight (UTC+2): DST, not a fixed offset', () => {
    expect(buildTaxRateRows({ ...base, startsOn: '2027-07-01', mode: 'delivery' })?.[0].effectiveFrom).toBe(
      '2027-06-30T22:00:00.000Z',
    );
  });

  it('an unmapped country falls back to UTC', () => {
    expect(buildTaxRateRows({ ...base, countryCode: 'ZZ', mode: 'delivery' })?.[0].effectiveFrom).toBe(
      '2027-01-01T00:00:00.000Z',
    );
  });

  it('returns null when any field is missing', () => {
    expect(buildTaxRateRows({ ...base, mode: 'all', taxClassId: '' })).toBeNull();
    expect(buildTaxRateRows({ ...base, mode: 'all', pct: '' })).toBeNull();
    expect(buildTaxRateRows({ ...base, mode: 'all', startsOn: '' })).toBeNull();
    expect(buildTaxRateRows({ ...base, mode: 'all', countryCode: '' })).toBeNull();
  });
});

describe('timeZoneForCountry', () => {
  it('maps known codes case-insensitively and falls back to UTC', () => {
    expect(timeZoneForCountry('DE')).toBe('Europe/Berlin');
    expect(timeZoneForCountry('de')).toBe('Europe/Berlin');
    expect(timeZoneForCountry('ZZ')).toBe('UTC');
  });
});

describe('localMidnightUtcIso', () => {
  it('handles winter and summer offsets', () => {
    expect(localMidnightUtcIso('2027-01-01', 'Europe/Berlin')).toBe('2026-12-31T23:00:00.000Z');
    expect(localMidnightUtcIso('2027-07-01', 'Europe/Berlin')).toBe('2027-06-30T22:00:00.000Z');
  });
  it('is correct on DST transition days (EU 2027: 28 Mar and 31 Oct)', () => {
    // Midnight 28 Mar is still CET (+1); the clocks jump at 02:00.
    expect(localMidnightUtcIso('2027-03-28', 'Europe/Berlin')).toBe('2027-03-27T23:00:00.000Z');
    // The day after is CEST (+2).
    expect(localMidnightUtcIso('2027-03-29', 'Europe/Berlin')).toBe('2027-03-28T22:00:00.000Z');
    // Midnight 31 Oct is still CEST (+2); the clocks fall back at 03:00.
    expect(localMidnightUtcIso('2027-10-31', 'Europe/Berlin')).toBe('2027-10-30T22:00:00.000Z');
    expect(localMidnightUtcIso('2027-11-01', 'Europe/Berlin')).toBe('2027-10-31T23:00:00.000Z');
  });
  it('UTC is the identity', () => {
    expect(localMidnightUtcIso('2027-01-01', 'UTC')).toBe('2027-01-01T00:00:00.000Z');
  });
});

describe('isLocalMidnight', () => {
  it('true at local midnight, in winter and summer', () => {
    expect(isLocalMidnight('2026-12-31T23:00:00.000Z', 'Europe/Berlin')).toBe(true);
    expect(isLocalMidnight('2027-06-30T22:00:00.000Z', 'Europe/Berlin')).toBe(true);
  });
  it('false when not exactly local midnight', () => {
    expect(isLocalMidnight('2027-01-01T00:00:00.000Z', 'Europe/Berlin')).toBe(false);
    expect(isLocalMidnight('2026-12-31T23:30:00.000Z', 'Europe/Berlin')).toBe(false);
  });
});

describe('formatEffectiveFrom', () => {
  it('shows the date only at local midnight', () => {
    expect(formatEffectiveFrom('2025-12-31T23:00:00.000Z', 'Europe/Berlin')).toBe('1 Jan 2026');
  });
  it('adds the time, in the country zone, when not local midnight', () => {
    expect(formatEffectiveFrom('2026-01-01T09:00:00.000Z', 'Europe/Berlin')).toBe('1 Jan 2026, 10:00');
  });
});
