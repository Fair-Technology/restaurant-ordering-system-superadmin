import { describe, expect, it } from 'vitest';
import { getShopStatus, isLegalOverdueOffline, offlineActionLabel } from './shop-status';

describe('getShopStatus', () => {
  it('a shop with no flags is online', () => {
    expect(getShopStatus({})).toEqual({ kind: 'online', label: 'Online', ordersPaused: false });
  });
  it('platform offline wins over owner offline', () => {
    expect(getShopStatus({ isPaused: true, offlineBySuperadmin: true })).toEqual({
      kind: 'offline-platform',
      label: 'Offline (platform)',
      ordersPaused: false,
    });
  });
  it('owner offline', () => {
    expect(getShopStatus({ isPaused: true })).toEqual({
      kind: 'offline-owner',
      label: 'Offline (owner)',
      ordersPaused: false,
    });
  });
  it('legal-overdue via the authoritative flag', () => {
    expect(getShopStatus({ offlineLegalOverdue: true, isPaused: true })).toEqual({
      kind: 'offline-legal',
      label: 'Offline (documents overdue)',
      ordersPaused: false,
    });
  });
  it('legal-overdue via the list fallback: paused with overdue items', () => {
    const legalSummary = { hasOverdueItems: true } as never;
    expect(getShopStatus({ isPaused: true, legalSummary }).kind).toBe('offline-legal');
    expect(isLegalOverdueOffline({ isPaused: true, legalSummary })).toBe(true);
    // Overdue items alone (shop still online) or paused without overdue items is not a legal takedown.
    expect(isLegalOverdueOffline({ legalSummary })).toBe(false);
    expect(isLegalOverdueOffline({ isPaused: true, legalSummary: { hasOverdueItems: false } as never })).toBe(false);
  });
  it('platform offline still wins over legal-overdue', () => {
    expect(getShopStatus({ offlineBySuperadmin: true, offlineLegalOverdue: true }).kind).toBe('offline-platform');
  });
  it('orders paused is carried through', () => {
    expect(getShopStatus({ ordersPaused: true })).toEqual({ kind: 'online', label: 'Online', ordersPaused: true });
  });
});

describe('offlineActionLabel', () => {
  const label = (shop: Parameters<typeof getShopStatus>[0]) =>
    offlineActionLabel(shop, getShopStatus(shop));
  it('online shop: Take offline', () => {
    expect(label({})).toBe('Take offline');
  });
  it('owner-offline, not platform-offline: Block from going online', () => {
    expect(label({ isPaused: true })).toBe('Block from going online');
  });
  it('legal-overdue shop: Block from going online', () => {
    expect(label({ offlineLegalOverdue: true })).toBe('Block from going online');
  });
  it('platform-offline: Bring back online (even if owner-offline too)', () => {
    expect(label({ offlineBySuperadmin: true })).toBe('Bring back online');
    expect(label({ isPaused: true, offlineBySuperadmin: true })).toBe('Bring back online');
  });
});
