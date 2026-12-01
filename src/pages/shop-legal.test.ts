import { describe, expect, it } from 'vitest';
import type { ShopLegalSummaryDto } from '../services/api';
import { dateOnlyToIso, daysOverdue, legalBadge, legalDocRows, legalPanelStatus, matchesLegalFilter, parseLegalFilter } from './shop-legal';

const doc = (over: Partial<ShopLegalSummaryDto['dpa']> = {}): ShopLegalSummaryDto['dpa'] => ({
  currentVersion: '1',
  acceptedVersion: '1',
  acceptedAt: '2026-01-10T09:00:00Z',
  needsAcceptance: false,
  appliesFrom: null,
  blocking: false,
  overdueSince: null,
  ...over,
});

const summary = (over: {
  dpa?: Partial<ShopLegalSummaryDto['dpa']>;
  privacyNotice?: Partial<ShopLegalSummaryDto['dpa']> & { unavailable?: boolean };
  platformTerms?: Partial<ShopLegalSummaryDto['dpa']>;
} = {}): ShopLegalSummaryDto => {
  const s: ShopLegalSummaryDto = {
    dpa: doc(over.dpa),
    privacyNotice: { ...doc(), unavailable: false, ...over.privacyNotice },
    platformTerms: doc(over.platformTerms),
    hasOpenItems: false,
    hasOverdueItems: false,
  };
  const all = [s.dpa, s.privacyNotice, s.platformTerms];
  s.hasOpenItems = all.some((d) => d.needsAcceptance);
  s.hasOverdueItems = all.some((d) => d.blocking);
  return s;
};

const waiting = (appliesFrom: string | null) => ({ needsAcceptance: true, appliesFrom, acceptedVersion: '0' });
/** Unaccepted and blocking the switch-on, but no deadline has passed (shop offline for another reason). */
const notAccepted = (appliesFrom: string | null = '2099-01-01') => ({ needsAcceptance: true, blocking: true, appliesFrom, overdueSince: null, acceptedVersion: '0' });
const overdue = (overdueSince: string) => ({ needsAcceptance: true, blocking: true, appliesFrom: overdueSince, overdueSince });

describe('legalDocRows', () => {
  it('accepted: version and date', () => {
    expect(legalDocRows(summary())[0]).toEqual({ key: 'dpa', state: { kind: 'accepted', version: '1', at: '2026-01-10T09:00:00Z' } });
  });
  it('inside the grace window: waiting with the date, not overdue', () => {
    expect(legalDocRows(summary({ dpa: waiting('2026-12-31') }))[0]!.state).toEqual({ kind: 'waiting', from: '2026-12-31' });
  });
  it('overdue: carries overdueSince', () => {
    expect(legalDocRows(summary({ dpa: overdue('2026-11-01') }))[0]!.state).toEqual({ kind: 'overdue', since: '2026-11-01' });
  });
  it('blocking without overdueSince is notAccepted; the future appliesFrom is NOT used as a fake "since"', () => {
    const state = legalDocRows(summary({ dpa: notAccepted('2099-01-01') }))[0]!.state;
    expect(state).toEqual({ kind: 'notAccepted' });
    expect(state).not.toHaveProperty('since');
  });
  it('never accepted with nothing to accept reads as missing, not overdue', () => {
    const s = summary({ dpa: { acceptedVersion: null, acceptedAt: null, currentVersion: null } });
    expect(legalDocRows(s)[0]!.state).toEqual({ kind: 'neverAccepted', open: false });
    expect(legalBadge(s)).toBeNull();
  });
  it('never accepted but needs acceptance without a grace date is open, not overdue', () => {
    const s = summary({ dpa: { acceptedVersion: null, acceptedAt: null, needsAcceptance: true } });
    expect(legalDocRows(s)[0]!.state).toEqual({ kind: 'neverAccepted', open: true });
    expect(legalBadge(s)).toEqual({ kind: 'waiting', from: null });
  });
  it('platform terms not published yet: notPublished, never open or overdue', () => {
    const s = summary({ platformTerms: { currentVersion: null, acceptedVersion: null, acceptedAt: null, needsAcceptance: true, blocking: true } });
    expect(legalDocRows(s)[2]!.state).toEqual({ kind: 'notPublished' });
    expect(legalBadge(s)).toBeNull();
    expect(legalPanelStatus(s)).toEqual({ kind: 'upToDate' });
  });
  it('privacy notice unavailable is its own state, distinct from never accepted', () => {
    const s = summary({ privacyNotice: { unavailable: true, acceptedVersion: null, acceptedAt: null, needsAcceptance: true } });
    expect(legalDocRows(s)[1]!.state).toEqual({ kind: 'unavailable' });
    expect(legalBadge(s)).toBeNull();
  });
});

describe('legalBadge', () => {
  it('is null when everything is accepted', () => expect(legalBadge(summary())).toBeNull());
  it('is null without a summary', () => expect(legalBadge(undefined)).toBeNull());
  it('waiting uses the earliest appliesFrom of the open documents', () => {
    const s = summary({ dpa: waiting('2026-12-20'), platformTerms: waiting('2026-12-05') });
    expect(legalBadge(s)).toEqual({ kind: 'waiting', from: '2026-12-05' });
  });
  it('overdue wins over waiting and uses the earliest overdueSince', () => {
    const s = summary({ dpa: waiting('2026-12-05'), privacyNotice: overdue('2026-11-20'), platformTerms: overdue('2026-11-02') });
    expect(legalBadge(s)).toEqual({ kind: 'overdue', since: '2026-11-02' });
  });
});

describe('legalBadge: not accepted (offline for another reason, no deadline passed)', () => {
  it('is notAccepted when that is the worst state', () => {
    expect(legalBadge(summary({ dpa: notAccepted() }))).toEqual({ kind: 'notAccepted' });
  });
  it('waiting/due wins over notAccepted', () => {
    expect(legalBadge(summary({ dpa: notAccepted(), platformTerms: waiting('2026-12-31') }))).toEqual({ kind: 'waiting', from: '2026-12-31' });
  });
  it('overdue wins over notAccepted', () => {
    expect(legalBadge(summary({ dpa: notAccepted(), platformTerms: overdue('2026-11-02') }))).toEqual({ kind: 'overdue', since: '2026-11-02' });
  });
  it('three documents, worst wins: overdue over waiting over notAccepted', () => {
    const all3 = summary({ dpa: notAccepted(), privacyNotice: waiting('2026-12-31'), platformTerms: overdue('2026-11-02') });
    expect(legalBadge(all3)).toEqual({ kind: 'overdue', since: '2026-11-02' });
    expect(legalPanelStatus(all3)).toEqual({ kind: 'overdue', count: 1 });
    const noOverdue = summary({ dpa: notAccepted(), privacyNotice: waiting('2026-12-31'), platformTerms: notAccepted() });
    expect(legalBadge(noOverdue)).toEqual({ kind: 'waiting', from: '2026-12-31' });
    expect(legalPanelStatus(noOverdue)).toEqual({ kind: 'due', count: 1 });
  });
});

describe('legalPanelStatus', () => {
  it('reports notAccepted (count) when that is the only issue', () => {
    expect(legalPanelStatus(summary({ dpa: notAccepted(), platformTerms: notAccepted() }))).toEqual({ kind: 'notAccepted', count: 2 });
  });
  it('counts overdue, then due, else up to date', () => {
    expect(legalPanelStatus(summary({ dpa: overdue('2026-11-01'), platformTerms: overdue('2026-11-02') }))).toEqual({ kind: 'overdue', count: 2 });
    expect(legalPanelStatus(summary({ dpa: waiting('2026-12-31') }))).toEqual({ kind: 'due', count: 1 });
    expect(legalPanelStatus(summary())).toEqual({ kind: 'upToDate' });
    expect(legalPanelStatus(undefined)).toBeNull();
  });
});

describe('matchesLegalFilter', () => {
  const open = summary({ dpa: waiting('2026-12-31') });
  const late = summary({ dpa: overdue('2026-11-01') });
  const fine = summary();
  it('all keeps everything, including rows without a summary', () => {
    expect([open, late, fine, undefined].every((s) => matchesLegalFilter(s, 'all'))).toBe(true);
  });
  it('open = hasOpenItems (overdue ones are open too)', () => {
    expect([open, late, fine].map((s) => matchesLegalFilter(s, 'open'))).toEqual([true, true, false]);
  });
  it('overdue = a genuinely overdue document', () => {
    expect([open, late, fine].map((s) => matchesLegalFilter(s, 'overdue'))).toEqual([false, true, false]);
  });
  it('a not-accepted (no deadline passed) shop is in "open" but not in "overdue", although hasOverdueItems is true', () => {
    const na = summary({ dpa: notAccepted() });
    expect(na.hasOverdueItems).toBe(true);
    expect(matchesLegalFilter(na, 'open')).toBe(true);
    expect(matchesLegalFilter(na, 'overdue')).toBe(false);
  });
});

describe('dateOnlyToIso', () => {
  it('pins a date-only value to local noon so formatDate keeps the calendar day', () => {
    expect(new Date(dateOnlyToIso('2026-12-05')).getDate()).toBe(5);
  });
});

describe('parseLegalFilter', () => {
  it('accepts only the exact filter values, else all', () => {
    expect(parseLegalFilter('open')).toBe('open');
    expect(parseLegalFilter('overdue')).toBe('overdue');
    expect(parseLegalFilter('all')).toBe('all');
    expect(parseLegalFilter(null)).toBe('all');
    expect(parseLegalFilter('Overdue')).toBe('all');
    expect(parseLegalFilter('x')).toBe('all');
  });
});

describe('daysOverdue', () => {
  const now = new Date(2026, 10, 12, 15, 30); // 12 Nov 2026, local
  it('is null for null or invalid input', () => {
    expect(daysOverdue(null, now)).toBeNull();
    expect(daysOverdue('not-a-date', now)).toBeNull();
  });
  it('counts whole calendar days', () => {
    expect(daysOverdue('2026-11-02', now)).toBe(10);
    expect(daysOverdue('2026-11-11', now)).toBe(1);
  });
  it('is 0 on the same day and never negative', () => {
    expect(daysOverdue('2026-11-12', now)).toBe(0);
    expect(daysOverdue('2026-12-01', now)).toBe(0);
  });
});
