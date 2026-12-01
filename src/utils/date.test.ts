import { describe, expect, it } from 'vitest';
import {
  REPORT_AGE_WARNING_DAYS,
  daysSince,
  formatDate,
  formatDateTime,
  formatPeriodLabel,
  formatWaiting,
  formatWaitingBare,
  isOverdueWaiting,
} from './date';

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

describe('daysSince', () => {
  const now = new Date(2026, 11, 1, 12, 0, 0); // local noon, 1 Dec 2026
  const ago = (days: number, h = 10) => new Date(2026, 11, 1 - days, h).toISOString();

  it('counts local calendar days', () => {
    expect(daysSince(ago(0), now)).toBe(0);
    expect(daysSince(ago(1), now)).toBe(1);
    expect(daysSince(ago(6), now)).toBe(6);
    expect(daysSince(ago(7), now)).toBe(7);
    expect(daysSince(ago(16), now)).toBe(16);
  });

  it('is calendar-based near midnight, not 24h-based', () => {
    const late = new Date(2026, 11, 1, 0, 5);
    expect(daysSince(new Date(2026, 10, 30, 23, 55).toISOString(), late)).toBe(1);
    expect(daysSince(new Date(2026, 10, 30, 0, 5).toISOString(), new Date(2026, 11, 1, 23, 55))).toBe(1);
  });

  it('is null for missing or invalid input', () => {
    expect(daysSince(undefined, now)).toBeNull();
    expect(daysSince(null, now)).toBeNull();
    expect(daysSince('', now)).toBeNull();
    expect(daysSince('not-a-date', now)).toBeNull();
  });

  it('clamps a future timestamp to 0', () => {
    expect(daysSince(new Date(2026, 11, 5).toISOString(), now)).toBe(0);
  });
});

describe('formatWaiting / isOverdueWaiting', () => {
  it('words the age', () => {
    expect(formatWaiting(0)).toBe('today');
    expect(formatWaiting(1)).toBe('waiting 1 day');
    expect(formatWaiting(6)).toBe('waiting 6 days');
    expect(formatWaiting(16)).toBe('waiting 16 days');
  });

  it('is overdue from the warning threshold', () => {
    expect(REPORT_AGE_WARNING_DAYS).toBe(7);
    expect(isOverdueWaiting(6)).toBe(false);
    expect(isOverdueWaiting(7)).toBe(true);
    expect(isOverdueWaiting(16)).toBe(true);
  });
});

describe('formatWaitingBare', () => {
  it('drops the leading "waiting" word', () => {
    expect(formatWaitingBare(0)).toBe('today');
    expect(formatWaitingBare(1)).toBe('1 day');
    expect(formatWaitingBare(3)).toBe('3 days');
  });
});
