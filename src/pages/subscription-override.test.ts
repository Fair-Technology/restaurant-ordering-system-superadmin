import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildLimitOverrideBody,
  buildOverrideBody,
  eligibleOverridePlans,
  orderLimitWarning,
  overrideEndDate,
  endOfDayIso,
  limitKeyLabel,
  limitLabel,
  limitOverrideError,
  planOverrideError,
} from './subscription-override';

describe('planOverrideError', () => {
  it('requires a plan', () => {
    expect(planOverrideError('', 'reason', '1_month')).toBe('Please select a plan');
  });
  it('requires a non-blank reason', () => {
    expect(planOverrideError('plan-1', '', '1_month')).toBe('Override reason is required');
    expect(planOverrideError('plan-1', '   ', '1_month')).toBe('Override reason is required');
  });
  it('checks plan, then reason, then duration', () => {
    expect(planOverrideError('', '', '')).toBe('Please select a plan');
    expect(planOverrideError('plan-1', '', '')).toBe('Override reason is required');
  });
  it('requires one of the three durations', () => {
    expect(planOverrideError('plan-1', 'r', '')).toBe('Please select a duration');
    expect(planOverrideError('plan-1', 'r', '2_months')).toBe('Please select a duration');
    for (const d of ['1_month', '3_months', 'unlimited']) expect(planOverrideError('plan-1', 'r', d), d).toBeNull();
  });
});

describe('buildOverrideBody', () => {
  it('trims the reason and sends duration, never overrideExpiresAt', () => {
    expect(buildOverrideBody('p2', '  trial ', '3_months')).toEqual({
      planId: 'p2',
      overrideReason: 'trial',
      duration: '3_months',
    });
  });
});

describe('overrideEndDate', () => {
  it('adds UTC months, independent of the local timezone', () => {
    const now = new Date('2026-01-31T10:00:00Z');
    const one = new Date(now);
    one.setUTCMonth(one.getUTCMonth() + 1);
    expect(overrideEndDate('1_month', now)?.toISOString()).toBe(one.toISOString());
    expect(overrideEndDate('3_months', new Date('2026-11-15T12:00:00Z'))?.toISOString()).toBe('2027-02-15T12:00:00.000Z');
  });
  it('is null for unlimited or blank', () => {
    expect(overrideEndDate('unlimited')).toBeNull();
    expect(overrideEndDate('')).toBeNull();
  });
});

describe('eligibleOverridePlans', () => {
  const plans = [
    { id: 'c', sortOrder: 3 },
    { id: 'a', sortOrder: 1 },
    { id: 'b', sortOrder: 2 },
  ];
  it('excludes lower plans, includes equal and higher, sorted', () => {
    expect(eligibleOverridePlans(plans, 2).map((p) => p.id)).toEqual(['b', 'c']);
  });
  it('returns all when there is no threshold', () => {
    expect(eligibleOverridePlans(plans, undefined).map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(eligibleOverridePlans(plans, null)).toHaveLength(3);
  });
});

describe('orderLimitWarning', () => {
  it('is null under the limit', () => {
    expect(orderLimitWarning(99, 100, 'Starter')).toBeNull();
  });
  it('warns at or over the limit', () => {
    const msg = 'This shop has already used 100 of 100 orders allowed this month on Starter. New orders will stop until next month.';
    expect(orderLimitWarning(100, 100, 'Starter')).toBe(msg);
    expect(orderLimitWarning(150, 100, 'Starter')).toContain('150 of 100');
  });
  it('is null for null, undefined or unlimited (-1) limits', () => {
    expect(orderLimitWarning(1000, null)).toBeNull();
    expect(orderLimitWarning(1000, undefined)).toBeNull();
    expect(orderLimitWarning(1000, -1)).toBeNull();
  });
});

describe('limitOverrideError', () => {
  it('accepts 0 and positive whole numbers', () => {
    for (const v of ['0', '1', '500']) expect(limitOverrideError(v, 'r'), v).toBeNull();
  });
  it('rejects blank, fractional, negative and non-numeric values', () => {
    for (const v of ['', '  ', '1.5', '-1', '-2', 'abc', 'NaN', 'Infinity']) {
      expect(limitOverrideError(v, 'r'), v).toBe('Enter a whole number, 0 or higher');
    }
  });
  it('ignores the typed value when Unlimited is ticked', () => {
    expect(limitOverrideError('', 'r', true)).toBeNull();
    expect(limitOverrideError('abc', 'r', true)).toBeNull();
    expect(limitOverrideError('', ' ', true)).toBe('Reason is required');
  });
  it('checks the value before the reason', () => {
    expect(limitOverrideError('', '')).toBe('Enter a whole number, 0 or higher');
  });
  it('requires a non-blank reason', () => {
    expect(limitOverrideError('10', ' ')).toBe('Reason is required');
  });
});

describe('limitLabel', () => {
  it('renders -1 as unlimited', () => {
    expect(limitLabel(-1)).toBe('unlimited');
    expect(limitLabel(0)).toBe('0');
    expect(limitLabel(25)).toBe('25');
  });
});

describe('endOfDayIso — expiry "through the end of that day" in the operator’s local time', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('Berlin (CET, UTC+1 in winter)', () => {
    vi.stubEnv('TZ', 'Europe/Berlin');
    expect(endOfDayIso('2026-12-31')).toBe('2026-12-31T22:59:59.000Z');
  });

  it('Sydney (AEDT, UTC+11): the instant lands on the same calendar day in UTC', () => {
    vi.stubEnv('TZ', 'Australia/Sydney');
    expect(endOfDayIso('2026-12-31')).toBe('2026-12-31T12:59:59.000Z');
  });

  it('UTC', () => {
    vi.stubEnv('TZ', 'UTC');
    expect(endOfDayIso('2026-07-01')).toBe('2026-07-01T23:59:59.000Z');
  });
});

describe('buildLimitOverrideBody', () => {
  beforeEach(() => {
    vi.stubEnv('TZ', 'UTC');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('sends -1 when Unlimited is ticked, whatever was typed', () => {
    expect(buildLimitOverrideBody('STAFF_ACCOUNTS', '12', 'r', '', true).limits).toEqual([
      { key: 'STAFF_ACCOUNTS', value: -1 },
    ]);
  });

  it('sends exactly one limit, trimmed reason, and null expiry when none picked', () => {
    expect(buildLimitOverrideBody('ORDERS_PER_MONTH', '200', '  Opening week ', '')).toEqual({
      limits: [{ key: 'ORDERS_PER_MONTH', value: 200 }],
      reason: 'Opening week',
      expiresAt: null,
    });
  });

  it('converts the expiry date to end of day', () => {
    expect(buildLimitOverrideBody('STAFF_ACCOUNTS', '-1', 'r', '2026-12-01').expiresAt).toBe('2026-12-01T23:59:59.000Z');
  });

  it('KNOWN GAP: the body never carries a second key, and the backend replaces the whole override', () => {
    // Setting STAFF_ACCOUNTS on a shop that already overrides ORDERS_PER_MONTH drops the latter.
    // See the PR description; this test pins the payload shape so a fix is a deliberate change.
    expect(buildLimitOverrideBody('STAFF_ACCOUNTS', '5', 'r', '').limits).toHaveLength(1);
  });
});

describe('limitKeyLabel', () => {
  it('maps known keys to human labels', () => {
    expect(limitKeyLabel('ORDERS_PER_MONTH')).toBe('Orders per month');
    expect(limitKeyLabel('STAFF_ACCOUNTS')).toBe('Staff accounts');
  });

  it('falls back to the raw key when unmapped', () => {
    expect(limitKeyLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW');
  });
});
