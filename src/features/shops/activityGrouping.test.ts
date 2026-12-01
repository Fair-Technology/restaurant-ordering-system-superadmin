import { describe, expect, it } from 'vitest';
import type { AuditEntry } from '../../services/api';
import { groupActivityEntries } from './activityGrouping';

const MIN = 60 * 1000;
const T0 = Date.parse('2026-11-30T16:00:00.000Z');

function e(id: string, minutes: number, o: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id,
    shopId: 's1',
    timestamp: new Date(T0 + minutes * MIN).toISOString(),
    actorType: 'admin',
    actorId: 'a1',
    action: 'shop.busy_mode_changed',
    entityType: 'shop',
    entityId: 'e1',
    entityName: 'Shop',
    ...o,
  } as AuditEntry;
}

const ids = (g: { entries: AuditEntry[] }[]) => g.map((x) => x.entries.map((y) => y.id));

describe('groupActivityEntries', () => {
  it('collapses a run of identical actor+action+entity within the window', () => {
    const g = groupActivityEntries([e('1', 0), e('2', 1), e('3', 2)]);
    expect(ids(g)).toEqual([['1', '2', '3']]);
  });

  it('does not merge a different actor', () => {
    expect(ids(groupActivityEntries([e('1', 0), e('2', 1, { actorId: 'a2' })]))).toEqual([['1'], ['2']]);
    expect(ids(groupActivityEntries([e('1', 0), e('2', 1, { actorType: 'superadmin' })]))).toEqual([['1'], ['2']]);
  });

  it('does not merge a different action', () => {
    expect(ids(groupActivityEntries([e('1', 0), e('2', 1, { action: 'shop.update' })]))).toEqual([['1'], ['2']]);
  });

  it('does not merge a different entity', () => {
    expect(ids(groupActivityEntries([e('1', 0), e('2', 1, { entityId: 'e2' })]))).toEqual([['1'], ['2']]);
    expect(ids(groupActivityEntries([e('1', 0), e('2', 1, { entityType: 'staff' })]))).toEqual([['1'], ['2']]);
  });

  it('splits a group when a different action sits in between', () => {
    const g = groupActivityEntries([e('1', 0), e('2', 1), e('x', 2, { action: 'shop.update' }), e('3', 3), e('4', 4)]);
    expect(ids(g)).toEqual([['1', '2'], ['x'], ['3', '4']]);
  });

  it('measures the window from the previous entry, not the group start', () => {
    // 0 -> 9 -> 18: each hop <= 10 min, so one group even though span is 18 min.
    expect(ids(groupActivityEntries([e('1', 0), e('2', 9), e('3', 18)]))).toEqual([['1', '2', '3']]);
    // 0 -> 5 -> 16: last hop is 11 min, so it splits.
    expect(ids(groupActivityEntries([e('1', 0), e('2', 5), e('3', 16)]))).toEqual([['1', '2'], ['3']]);
    // exactly 10 min merges
    expect(ids(groupActivityEntries([e('1', 0), e('2', 10)]))).toEqual([['1', '2']]);
  });

  it('produces a group of length 1 for a lone entry', () => {
    const g = groupActivityEntries([e('1', 0)]);
    expect(g).toHaveLength(1);
    expect(g[0].entries).toHaveLength(1);
    expect(g[0].startIso).toBe(g[0].endIso);
  });

  it('returns no groups for no entries', () => {
    expect(groupActivityEntries([])).toEqual([]);
  });

  it('produces a group of exactly 2', () => {
    const g = groupActivityEntries([e('1', 0), e('2', 1)]);
    expect(g).toHaveLength(1);
    expect(g[0].entries).toHaveLength(2);
  });

  it('computes startIso/endIso by value even when input is descending or unordered', () => {
    const desc = groupActivityEntries([e('3', 4), e('2', 2), e('1', 0)]);
    expect(desc).toHaveLength(1);
    expect(desc[0].startIso).toBe(e('1', 0).timestamp);
    expect(desc[0].endIso).toBe(e('3', 4).timestamp);
    expect(desc[0].entries.map((x) => x.id)).toEqual(['3', '2', '1']);

    const mixed = groupActivityEntries([e('b', 2), e('c', 5), e('a', 0)]);
    expect(mixed[0].startIso).toBe(e('a', 0).timestamp);
    expect(mixed[0].endIso).toBe(e('c', 5).timestamp);
  });

  it('compares timestamps as dates, not strings (differing offsets)', () => {
    const a = e('1', 0, { timestamp: '2026-11-30T17:00:00+01:00' }); // 16:00Z
    const b = e('2', 0, { timestamp: '2026-11-30T16:05:00Z' });
    const g = groupActivityEntries([a, b]);
    expect(g[0].startIso).toBe(a.timestamp);
    expect(g[0].endIso).toBe(b.timestamp);
  });
});
