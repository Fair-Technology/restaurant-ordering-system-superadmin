import { vi } from 'vitest';

/** Mock state for the plan-panel tests: one mutable bag the mocked API hooks read (no app imports, so `vi.mock` factories can load it). */
export const mocks = {
  canWrite: true,
  plans: [] as Record<string, unknown>[],
  /** By plan id; an id with no entry answers like the API does for an unknown plan. */
  detail: {} as Record<string, Record<string, unknown>>,
  loadError: { status: 404 } as { status: number | string },
  pricing: [] as Record<string, unknown>[],
  pricingError: false,
  refetch: vi.fn(),
  updatePlan: vi.fn(),
  setPricing: vi.fn(),
};

export const ok = () => ({ unwrap: () => Promise.resolve({}) });
export const fail = (error: string) => ({ unwrap: () => Promise.reject({ data: { error } }) });

export function resetMocks() {
  mocks.canWrite = true;
  mocks.plans = [];
  mocks.detail = {};
  mocks.loadError = { status: 404 };
  mocks.pricing = [];
  mocks.pricingError = false;
  mocks.refetch = vi.fn();
  mocks.updatePlan = vi.fn(ok);
  mocks.setPricing = vi.fn(ok);
}

export function apiMock() {
  return {
    useGetPlansQuery: () => ({ data: { plans: mocks.plans }, isLoading: false, isError: false }),
    useCreatePlanMutation: () => [vi.fn(), { isLoading: false }],
    useGetPlanQuery: ({ planId }: { planId: string }) => {
      const d = mocks.detail[planId];
      return d
        ? { data: { plan: d }, currentData: { plan: d }, isError: false, refetch: mocks.refetch }
        : { data: undefined, currentData: undefined, isError: true, error: mocks.loadError, refetch: mocks.refetch };
    },
    useUpdatePlanMutation: () => [(...a: unknown[]) => mocks.updatePlan(...a), { isLoading: false }],
    useGetPlanPricingQuery: () =>
      mocks.pricingError
        ? { data: undefined, currentData: undefined, isError: true, refetch: mocks.refetch }
        : { data: mocks.pricing, currentData: mocks.pricing, isError: false, refetch: mocks.refetch },
    useSetPlanPricingMutation: () => [(...a: unknown[]) => mocks.setPricing(...a), { isLoading: false }],
  };
}

export const basePlan = {
  id: 'p1',
  name: 'Pro',
  internalKey: 'pro',
  isVisible: true,
  isDefault: false,
  sortOrder: 1,
  limits: [] as { key: string; value: number }[],
};

/** Puts a plan in the list and in the by-id store. */
export function addPlan(over: Record<string, unknown> = {}) {
  const plan = { ...basePlan, ...over };
  mocks.plans = [...mocks.plans, plan];
  mocks.detail[plan.id as string] = plan;
  return plan;
}
