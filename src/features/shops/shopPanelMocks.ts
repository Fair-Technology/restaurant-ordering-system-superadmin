import { vi } from 'vitest';

/**
 * Mock state for the shop-panel tests: one mutable bag the mocked API hooks read. Kept free of app imports
 * so `vi.mock` factories can load it without a circular import of the module being mocked.
 */
export const mocks = {
  canWrite: true,
  shops: [] as Record<string, unknown>[],
  /** By shop id; an id with no entry answers like the API does for an unknown shop. */
  detail: {} as Record<string, Record<string, unknown>>,
  detailError: { status: 404 } as { status: number },
  /** Total orders the mocked orders query reports. */
  ordersTotal: 7,
  update: vi.fn(),
  setLimit: vi.fn(),
  restore: vi.fn(),
  setOffline: vi.fn(),
};

export const ok = () => ({ unwrap: () => Promise.resolve({}) });
export const fail = (data?: unknown) => ({ unwrap: () => Promise.reject(data ? { data } : new Error('boom')) });

export function resetMocks() {
  mocks.canWrite = true;
  mocks.shops = [];
  mocks.detail = {};
  mocks.detailError = { status: 404 };
  mocks.ordersTotal = 7;
  mocks.update = vi.fn(ok);
  mocks.setLimit = vi.fn(ok);
  mocks.restore = vi.fn(ok);
  mocks.setOffline = vi.fn(ok);
}

export function apiMock() {
  return {
    useGetShopsQuery: () => ({ data: { shops: mocks.shops }, isLoading: false, isError: false }),
    useGetShopByIdQuery: ({ shopId }: { shopId: string }) => {
      const d = mocks.detail[shopId];
      return d
        ? { data: d, currentData: d, isError: false }
        : { data: undefined, currentData: undefined, isError: true, error: mocks.detailError };
    },
    useUpdateShopMutation: () => [(...a: unknown[]) => mocks.update(...a), { isLoading: false }],
    useSetMissedOrdersPauseLimitMutation: () => [(...a: unknown[]) => mocks.setLimit(...a), { isLoading: false }],
    useRestoreShopMutation: () => [(...a: unknown[]) => mocks.restore(...a), { isLoading: false }],
    useSetShopOfflineBySuperadminMutation: () => [(...a: unknown[]) => mocks.setOffline(...a), { isLoading: false }],
    useGetShopSubscriptionQuery: () => ({
      data: { subscription: { status: 'free' }, entitlements: { planId: 'basic' } },
      isError: false,
    }),
    useGetPlansQuery: () => ({ data: { plans: [{ id: 'basic', name: 'Basic' }] } }),
    useGetShopUsageQuery: () => ({
      data: { usage: { acceptedOrderCount: 25 }, ordersPerMonthLimit: 30 },
      isError: false,
    }),
    useGetOrdersByShopQuery: () => ({ data: { orders: [], total: mocks.ordersTotal, pageSize: 1 }, isLoading: false, isError: false }),
    useGetAuditEntriesQuery: () => ({ data: { entries: [], total: 0 }, isError: false }),
  };
}

export const baseShop = {
  id: 'a1',
  name: 'Alpha Cafe',
  slug: 'alpha',
  currency: 'EUR',
  createdAt: '2025-01-01T00:00:00Z',
  isDeleted: false,
  isPaused: false,
  ordersPaused: false,
  offlineBySuperadmin: false,
  missedOrdersPauseLimit: 3,
  address: { street: 'Hauptstr. 1', postcode: '80331', city: 'München', state: 'Bayern', country: 'Germany' },
};

/** Puts a shop in the list (summary, no country code) and in the by-id store (detail). */
export function addShop(over: Record<string, unknown> = {}, inList = true) {
  const shop = { ...baseShop, ...over };
  if (inList) mocks.shops = [...mocks.shops, shop];
  mocks.detail[shop.id as string] = { ...shop, countryCode: 'DE' };
  return shop;
}
