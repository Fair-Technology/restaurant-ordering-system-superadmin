// @vitest-environment jsdom
// Real RTK Query hooks (network faked): switching `?plan=` must not show or save the previous plan while the new one loads.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import type { Middleware, Reducer } from '@reduxjs/toolkit';

const h = vi.hoisted(() => ({ pending: new Map<string, (v: unknown) => void>() }));
vi.mock('../../auth/platformAccess', () => ({ useCanWrite: () => true }));
vi.mock('../../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../../services/api', async () => {
  const { createApi, fakeBaseQuery } = await import('@reduxjs/toolkit/query/react');
  const api = createApi({
    baseQuery: fakeBaseQuery(),
    endpoints: (b) => ({
      getPlans: b.query<unknown, unknown>({ queryFn: () => ({ data: { plans: [] } }) }),
      getPlan: b.query<unknown, { planId: string }>({
        queryFn: (arg) => new Promise((resolve) => { h.pending.set(arg.planId, (data) => resolve({ data })); }),
      }),
      getPlanPricing: b.query<unknown, { planId: string }>({ queryFn: () => ({ data: [] }) }),
      updatePlan: b.mutation<unknown, unknown>({ queryFn: () => ({ data: {} }) }),
      setPlanPricing: b.mutation<unknown, unknown>({ queryFn: () => ({ data: {} }) }),
      createPlan: b.mutation<unknown, unknown>({ queryFn: () => ({ data: {} }) }),
    }),
  });
  return {
    api,
    useGetPlansQuery: api.useGetPlansQuery,
    useGetPlanQuery: api.useGetPlanQuery,
    useGetPlanPricingQuery: api.useGetPlanPricingQuery,
    useUpdatePlanMutation: api.useUpdatePlanMutation,
    useSetPlanPricingMutation: api.useSetPlanPricingMutation,
    useCreatePlanMutation: api.useCreatePlanMutation,
  };
});

import { api } from '../../services/api';
import { PlansPage } from '../../pages/PlansPage';

interface AnyApi { reducerPath: string; reducer: Reducer; middleware: Middleware }
const plan = (id: string, name: string) => ({
  plan: { id, name, internalKey: id, isVisible: true, sortOrder: 1, isDefault: false, limits: [] },
});

describe('plan panel plan change', () => {
  afterEach(() => { cleanup(); h.pending.clear(); });

  it('shows a loading state, not plan A, while plan B loads, and remounts the form per plan', async () => {
    const a = api as unknown as AnyApi;
    const store = configureStore({ reducer: { [a.reducerPath]: a.reducer }, middleware: (gdm) => gdm().concat(a.middleware) });
    const router = createMemoryRouter([{ path: '/plans', element: <PlansPage /> }], { initialEntries: ['/plans?plan=A'] });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);

    await waitFor(() => expect(h.pending.has('A')).toBe(true));
    await act(async () => { h.pending.get('A')!(plan('A', 'Plan Alpha')); });
    await waitFor(() => expect(screen.getByDisplayValue('Plan Alpha')).toBeTruthy());
    expect(screen.getByRole('dialog', { name: 'Plan: Plan Alpha' })).toBeTruthy();

    await act(async () => { await router.navigate('/plans?plan=B'); });
    expect(screen.queryByDisplayValue('Plan Alpha')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(screen.getByText('Loading plan…')).toBeTruthy();

    await waitFor(() => expect(h.pending.has('B')).toBe(true));
    await act(async () => { h.pending.get('B')!(plan('B', 'Plan Beta')); });
    await waitFor(() => expect(screen.getByDisplayValue('Plan Beta')).toBeTruthy());
    fireEvent.change(screen.getByPlaceholderText('Plan name'), { target: { value: 'Edited' } });
    expect((screen.getByRole('button', { name: 'Save changes' }) as HTMLButtonElement).disabled).toBe(false);
  });
});
