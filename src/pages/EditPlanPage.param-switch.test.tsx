// @vitest-environment jsdom
// Real RTK Query hooks (network faked): a route-param-only change must not show or save the old plan.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

const h = vi.hoisted(() => ({ pending: new Map<string, (v: unknown) => void>() }));
vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: () => {}, proceed: () => {} }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));
vi.mock('../services/api', async () => {
  const { createApi, fakeBaseQuery } = await import('@reduxjs/toolkit/query/react');
  const api = createApi({
    baseQuery: fakeBaseQuery(),
    endpoints: (b) => ({
      getPlan: b.query<unknown, { planId: string }>({
        queryFn: (arg) => new Promise((resolve) => { h.pending.set(arg.planId, (data) => resolve({ data })); }),
      }),
      updatePlan: b.mutation<unknown, unknown>({ queryFn: () => ({ data: {} }) }),
    }),
  });
  return {
    api,
    useGetPlanQuery: api.useGetPlanQuery,
    useUpdatePlanMutation: api.useUpdatePlanMutation,
    useGetShopByIdQuery: () => ({ data: undefined }),
  };
});

import { configureStore } from '@reduxjs/toolkit';
import { api } from '../services/api';
import type { Reducer, Middleware } from '@reduxjs/toolkit';
interface AnyApi { reducerPath: string; reducer: Reducer; middleware: Middleware }
import { EditPlanPage } from './EditPlanPage';

const plan = (id: string, name: string) => ({
  plan: { id, name, internalKey: id, isVisible: true, sortOrder: 1, isDefault: false, limits: [] },
});
function Jump() {
  const navigate = useNavigate();
  return <button onClick={() => navigate('/plans/B')}>jump</button>;
}

describe('EditPlanPage route param change', () => {
  afterEach(() => { cleanup(); h.pending.clear(); });

  it('shows a loading state, not plan A, while plan B loads', async () => {
    const store = configureStore({
      reducer: { [(api as unknown as AnyApi).reducerPath]: (api as unknown as AnyApi).reducer },
      middleware: (gdm) => gdm().concat((api as unknown as AnyApi).middleware),
    });
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/plans/A']}>
          <Jump />
          <Routes><Route path="/plans/:planId" element={<EditPlanPage />} /></Routes>
        </MemoryRouter>
      </Provider>,
    );
    await act(async () => { h.pending.get('A')!(plan('A', 'Plan Alpha')); });
    await waitFor(() => expect(screen.getByDisplayValue('Plan Alpha')).toBeTruthy());

    fireEvent.click(screen.getByText('jump'));
    expect(screen.queryByDisplayValue('Plan Alpha')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save Changes' })).toBeNull();

    await act(async () => { h.pending.get('B')!(plan('B', 'Plan Beta')); });
    await waitFor(() => expect(screen.getByDisplayValue('Plan Beta')).toBeTruthy());
  });
});
