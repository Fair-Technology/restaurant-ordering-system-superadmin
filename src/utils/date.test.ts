import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatPeriodLabel } from './date';

// Midday UTC keeps the calendar day stable across timezones.
const ISO = '2026-10-02T12:41:02.000Z';

describe('formatDate', () => {
  it('formats as day, short month, year (never numeric)', () => {
    expect(formatDate(ISO)).toMatch(/^2 Oct 2026$/);
  });
});

describe('formatDateTime', () => {
  it('formats as day, short month, year with 24h hour:minute', () => {
    expect(formatDateTime(ISO)).toMatch(/^2 Oct 2026, \d{2}:\d{2}$/);
  });
});

describe('formatPeriodLabel', () => {
  it('formats a period key as full month name and year', () => {
    expect(formatPeriodLabel('2026-11')).toBe('November 2026');
    expect(formatPeriodLabel('2026-01')).toBe('January 2026');
    expect(formatPeriodLabel('2026-12')).toBe('December 2026');
  });

  it('returns the raw key when it is not a valid period', () => {
    expect(formatPeriodLabel('2026-13')).toBe('2026-13');
    expect(formatPeriodLabel('nope')).toBe('nope');
  });
});
