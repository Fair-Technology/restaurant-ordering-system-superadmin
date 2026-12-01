import { describe, expect, it } from 'vitest';
import type { ShopLegalSummaryDto, ContentReport, PlatformLegalIdentityDto, RejectionWatchRowDto, ShopSummaryDto } from '../services/api';
import {
  formatLegalDueSoonLabel,
  formatNearOrderLimitSubtext,
  formatPaymentFailedSubtext,
  isLegalIdentityIncomplete,
  joinNames,
  selectAutoPaused,
  selectChangeRequests,
  selectDeclineWatchCount,
  selectLegalDueSoon,
  selectLegalOverdue,
  selectOldestReportAge,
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

describe('selectOldestReportAge', () => {
  const now = new Date(2026, 11, 1, 12, 0, 0);
  const rep = (status: string, daysAgo: number | null): ContentReport =>
    ({
      id: 'r',
      status,
      receivedAt: daysAgo == null ? undefined : new Date(2026, 11, 1 - daysAgo, 10).toISOString(),
    }) as unknown as ContentReport;

  it('is null for an empty list or only decided reports', () => {
    expect(selectOldestReportAge([], now)).toBeNull();
    expect(selectOldestReportAge([rep('actioned', 30), rep('dismissed', 20)], now)).toBeNull();
  });

  it('picks the oldest received report and ignores decided ones', () => {
    expect(selectOldestReportAge([rep('received', 2), rep('received', 16), rep('actioned', 40)], now)).toEqual({
      label: 'oldest waiting 16 days',
      overdue: true,
    });
  });

  it('reads "oldest today" for a same-day report, not overdue', () => {
    expect(selectOldestReportAge([rep('received', 0)], now)).toEqual({ label: 'oldest today', overdue: false });
  });

  it('skips a report with a missing date, falling back to the next oldest', () => {
    expect(selectOldestReportAge([rep('received', null), rep('received', 3)], now)).toEqual({
      label: 'oldest waiting 3 days',
      overdue: false,
    });
    expect(selectOldestReportAge([rep('received', null)], now)).toBeNull();
  });

  it('turns overdue at exactly 7 days', () => {
    expect(selectOldestReportAge([rep('received', 6)], now)?.overdue).toBe(false);
    expect(selectOldestReportAge([rep('received', 7)], now)?.overdue).toBe(true);
  });
});

const ldoc = (over: Record<string, unknown> = {}) => ({
  currentVersion: '1',
  acceptedVersion: '1',
  acceptedAt: '2026-01-10T09:00:00Z',
  needsAcceptance: false,
  appliesFrom: null,
  blocking: false,
  overdueSince: null,
  ...over,
});
const legal = (dpa: Record<string, unknown> = {}): ShopLegalSummaryDto =>
  ({
    dpa: ldoc(dpa),
    privacyNotice: { ...ldoc(), unavailable: false },
    platformTerms: ldoc(),
    hasOpenItems: false,
    hasOverdueItems: false,
  }) as unknown as ShopLegalSummaryDto;
const overdueLegal = () => legal({ needsAcceptance: true, blocking: true, appliesFrom: '2026-10-01', overdueSince: '2026-10-01' });
const waitingLegal = (from: string | null) => legal({ needsAcceptance: true, acceptedVersion: '0', appliesFrom: from });

const notAcceptedLegal = () => legal({ needsAcceptance: true, blocking: true, appliesFrom: '2099-01-01', overdueSince: null });

describe('selectLegalOverdue: not-accepted shops', () => {
  it('does not count an owner-paused shop with a not-accepted (no deadline passed) document, but still counts real overdue', () => {
    const shops = [
      shop({ id: '1', name: 'Paused', isPaused: true, offlineLegalOverdue: false, legalSummary: notAcceptedLegal() }),
      shop({ id: '2', name: 'Legal', isPaused: true, offlineLegalOverdue: true, legalSummary: overdueLegal() }),
      shop({ id: '3', name: 'Passed', legalSummary: overdueLegal() }),
    ];
    expect(selectLegalOverdue(shops)).toEqual({ count: 2, names: ['Legal', 'Passed'] });
    expect(selectLegalDueSoon(shops)).toEqual({ count: 0, names: [], earliestDate: null });
  });
});

describe('selectLegalOverdue', () => {
  it('counts overdue shops only, excluding deleted and merely-waiting shops', () => {
    const shops = [
      shop({ id: '1', name: 'A', legalSummary: overdueLegal() }),
      shop({ id: '2', name: 'B', legalSummary: overdueLegal(), isDeleted: true }),
      shop({ id: '3', name: 'C', legalSummary: waitingLegal('2026-12-31') }),
      shop({ id: '4', name: 'D', legalSummary: legal() }),
      shop({ id: '5', name: 'E' }),
    ];
    expect(selectLegalOverdue(shops)).toEqual({ count: 1, names: ['A'] });
  });
});

describe('selectLegalDueSoon', () => {
  it('excludes overdue and deleted shops and picks the earliest date', () => {
    const shops = [
      shop({ id: '1', name: 'A', legalSummary: waitingLegal('2026-12-31') }),
      shop({ id: '2', name: 'B', legalSummary: waitingLegal('2026-12-15') }),
      shop({ id: '3', name: 'C', legalSummary: overdueLegal() }),
      shop({ id: '4', name: 'D', legalSummary: waitingLegal('2026-01-01'), isDeleted: true }),
    ];
    expect(selectLegalDueSoon(shops)).toEqual({ count: 2, names: ['A', 'B'], earliestDate: '2026-12-15' });
  });

  it('excludes paused and platform-offline shops from count, names and earliestDate', () => {
    const shops = [
      shop({ id: '1', name: 'Running', legalSummary: waitingLegal('2026-12-31') }),
      shop({ id: '2', name: 'Paused', isPaused: true, legalSummary: waitingLegal('2026-12-01') }),
      shop({ id: '3', name: 'Offline', offlineBySuperadmin: true, legalSummary: waitingLegal('2026-12-02') }),
    ];
    expect(selectLegalDueSoon(shops)).toEqual({ count: 1, names: ['Running'], earliestDate: '2026-12-31' });
  });

  it('earliestDate is null when no waiting shop has a date', () => {
    const shops = [shop({ legalSummary: waitingLegal(null) })];
    expect(selectLegalDueSoon(shops)).toEqual({ count: 1, names: ['Ma Pasta'], earliestDate: null });
  });

  it('is empty when nothing is due', () => {
    expect(selectLegalDueSoon([shop({ legalSummary: legal() })])).toEqual({ count: 0, names: [], earliestDate: null });
  });
});

describe('formatLegalDueSoonLabel', () => {
  it('renders the dated text with singular/plural', () => {
    expect(formatLegalDueSoonLabel(1, '2026-12-15')).toBe('restaurant must accept documents by 15 Dec 2026');
    expect(formatLegalDueSoonLabel(2, '2026-12-15')).toBe('restaurants must accept documents by 15 Dec 2026');
  });
  it('falls back to "soon" without a date', () => {
    expect(formatLegalDueSoonLabel(1, null)).toBe('restaurant must accept documents soon');
    expect(formatLegalDueSoonLabel(3, null)).toBe('restaurants must accept documents soon');
  });
});
