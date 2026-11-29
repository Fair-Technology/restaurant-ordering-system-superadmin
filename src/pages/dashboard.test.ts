import { describe, expect, it } from 'vitest';
import type { PlatformLegalIdentityDto, RejectionWatchRowDto, ShopSummaryDto } from '../services/api';
import {
  formatNearOrderLimitSubtext,
  formatPaymentFailedSubtext,
  isLegalIdentityIncomplete,
  joinNames,
  selectAutoPaused,
  selectChangeRequests,
  selectDeclineWatchCount,
  selectRestaurantCounts,
} from './dashboard';

const shop = (o: Record<string, unknown> = {}) =>
  ({
    id: 's1',
    name: 'Ma Pasta',
    isDeleted: false,
    isPaused: false,
    offlineBySuperadmin: false,
    pendingNameChange: null,
    pendingAddressChange: null,
    ordersAutoPaused: null,
    createdAt: '2020-01-01T00:00:00Z',
    ...o,
  }) as unknown as ShopSummaryDto;

describe('joinNames', () => {
  it('joins up to 2 and truncates the rest', () => {
    expect(joinNames([])).toBe('');
    expect(joinNames(['A'])).toBe('A');
    expect(joinNames(['A', 'B'])).toBe('A, B');
    expect(joinNames(['A', 'B', 'C', 'D', 'E'])).toBe('A, B +3 more');
    expect(joinNames(['A', 'B', 'C'], 1)).toBe('A +2 more');
  });
});

describe('selectChangeRequests', () => {
  it('labels name vs address, address wins, skips deleted', () => {
    const r = selectChangeRequests([
      shop({ id: 'a', name: 'A', pendingNameChange: {} }),
      shop({ id: 'b', name: 'B', pendingAddressChange: {} }),
      shop({ id: 'c', name: 'C', pendingNameChange: {}, pendingAddressChange: {} }),
      shop({ id: 'd', name: 'D', pendingNameChange: {}, isDeleted: true }),
      shop({ id: 'e', name: 'E' }),
    ]);
    expect(r.count).toBe(3);
    expect(r.items.map((i) => i.label)).toEqual(['A - new name', 'B - new address', 'C - new address']);
  });
});

describe('selectAutoPaused', () => {
  it('counts non-deleted auto-paused shops', () => {
    const r = selectAutoPaused([
      shop({ name: 'A', ordersAutoPaused: { at: 'x' } }),
      shop({ name: 'B', ordersAutoPaused: { at: 'x' }, isDeleted: true }),
      shop({ name: 'C' }),
    ]);
    expect(r).toEqual({ count: 1, names: ['A'] });
  });
});

describe('selectDeclineWatchCount', () => {
  it('counts only rows with non-empty flags', () => {
    const row = (flags: string[]) => ({ rejections: { flags } }) as unknown as RejectionWatchRowDto;
    expect(selectDeclineWatchCount([row(['x']), row([]), row(['a', 'b'])])).toBe(2);
  });
});

describe('selectRestaurantCounts', () => {
  const now = new Date('2026-11-30T00:00:00Z').getTime();
  const DAY = 24 * 60 * 60 * 1000;
  it('excludes deleted shops and splits online/offline', () => {
    const r = selectRestaurantCounts(
      [
        shop(),
        shop({ isPaused: true }),
        shop({ offlineBySuperadmin: true }),
        shop({ isDeleted: true, isPaused: true, createdAt: new Date(now).toISOString() }),
      ],
      now,
    );
    expect(r).toEqual({ online: 1, offline: 2, newLast30Days: 0 });
  });
  it('treats exactly 30 days as new and 30 days + 1ms as not', () => {
    const r = selectRestaurantCounts(
      [
        shop({ createdAt: new Date(now - 30 * DAY).toISOString() }),
        shop({ createdAt: new Date(now - 30 * DAY - 1).toISOString() }),
      ],
      now,
    );
    expect(r.newLast30Days).toBe(1);
  });
});

describe('subtext formatters', () => {
  it('formats near order limit', () => {
    expect(
      formatNearOrderLimitSubtext({ shopId: 's', name: 'Ma Pasta', acceptedOrderCount: 85, limit: 100, warningLevel: 80 }),
    ).toBe('Ma Pasta - 85 of 100');
  });
  it('pluralises days', () => {
    const f = (daysLeft: number) =>
      formatPaymentFailedSubtext({ shopId: 's', name: 'X', daysLeft, graceEndsAt: '', droppedForNonPayment: false });
    expect(f(0)).toBe('X - 0 days left');
    expect(f(1)).toBe('X - 1 day left');
    expect(f(5)).toBe('X - 5 days left');
  });
});

describe('isLegalIdentityIncomplete', () => {
  const full = {
    platformName: 'P',
    operator: { legalName: 'L', address: 'A', email: 'e@x.com' },
  } as unknown as PlatformLegalIdentityDto;
  it('is false when complete', () => expect(isLegalIdentityIncomplete(full)).toBe(false));
  it.each([
    ['platformName', { ...full, platformName: ' ' }],
    ['legalName', { ...full, operator: { ...full.operator, legalName: '' } }],
    ['address', { ...full, operator: { ...full.operator, address: '  ' } }],
    ['email', { ...full, operator: { ...full.operator, email: '' } }],
  ])('is true when %s is blank', (_n, v) => expect(isLegalIdentityIncomplete(v as PlatformLegalIdentityDto)).toBe(true));
});
