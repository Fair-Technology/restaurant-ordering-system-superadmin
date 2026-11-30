// @vitest-environment jsdom
// Real RTK Query hooks + store (only the network is faked) so the test exercises RTK's actual
// arg-change semantics: `data` keeps the previous arg's result while the new arg loads.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';

const h = vi.hoisted(() => ({
  pending: new Map<string, (v: unknown) => void>(),
  guardState: { current: 'unblocked' as 'unblocked' | 'blocked' },
  reset: () => {},
  proceed: () => {},
}));

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: h.guardState.current, reset: h.reset, proceed: h.proceed }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));

vi.mock('../services/api', async () => {
  const { createApi, fakeBaseQuery } = await import('@reduxjs/toolkit/query/react');
  const api = createApi({
    baseQuery: fakeBaseQuery(),
    endpoints: (b) => ({
      getReferenceLists: b.query<unknown, { countryCode: string }>({
        queryFn: (arg) => new Promise((resolve) => {
          h.pending.set(arg.countryCode, (data) => resolve({ data }));
        }),
      }),
      updateReferenceLists: b.mutation<unknown, unknown>({
        queryFn: () => ({ data: {} }),
      }),
    }),
  });
  return {
    api,
    useGetShopByIdQuery: () => ({ data: undefined }),
    useGetReferenceListsQuery: api.useGetReferenceListsQuery,
    useUpdateReferenceListsMutation: api.useUpdateReferenceListsMutation,
  };
});

import { configureStore } from '@reduxjs/toolkit';
import { api } from '../services/api';
import type { Reducer, Middleware } from '@reduxjs/toolkit';
interface AnyApi { reducerPath: string; reducer: Reducer; middleware: Middleware }
import { ReferenceListsPage } from './ReferenceListsPage';

const entry = (id: string) => ({ id, labels: { de: `${id}-de`, en: `${id}-en` }, isActive: true });
const de = {
  countryCode: 'DE',
  allergens: Array.from({ length: 14 }, (_, i) => entry(`a${i}`)),
  additives: [],
  taxClasses: [entry('std')],
  defaultTaxClassId: 'std',
  taxRates: [],
  updatedAt: '2026-01-01T00:00:00Z',
};
const empty = (countryCode: string) => ({
  countryCode, allergens: [], additives: [], taxClasses: [], defaultTaxClassId: null, taxRates: [], updatedAt: null,
});

function mount() {
  const store = configureStore({
    reducer: { [(api as unknown as AnyApi).reducerPath]: (api as unknown as AnyApi).reducer },
    middleware: (gdm) => gdm().concat((api as unknown as AnyApi).middleware),
  });
  return render(<Provider store={store}><ReferenceListsPage /></Provider>);
}
const resolve = (cc: string, data: unknown) => act(async () => { h.pending.get(cc)!(data); });
const shown = () => waitFor(() => expect(screen.getAllByDisplayValue("a13-en").length).toBeGreaterThan(0));
const country = () => screen.getByLabelText('Country') as HTMLInputElement;
const save = () => screen.getByRole('button', { name: 'Save lists' }) as HTMLButtonElement;
const switchTo = (v: string) => fireEvent.change(country(), { target: { value: v } });

describe('ReferenceListsPage country switching', () => {
  afterEach(() => {
    cleanup();
    h.pending.clear();
    h.guardState.current = 'unblocked';
  });

  it('never shows or saves the previous country while the new one loads', async () => {
    mount();
    await resolve("DE", de); await shown();
    expect(screen.getAllByDisplayValue("a13-en").length).toBeGreaterThan(0);

    switchTo('EN');
    // EN in flight: Germany's rows must be gone and nothing may be saveable.
    expect(screen.queryAllByDisplayValue("a13-en")).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Save lists' })).toBeNull();
    expect(screen.getByText('Loading lists')).toBeTruthy();

    await resolve('EN', empty('EN'));
    await waitFor(() => expect(screen.getAllByText('No entries yet.').length).toBeGreaterThan(0));
    expect(screen.queryAllByDisplayValue("a13-en")).toHaveLength(0);
    expect(save().disabled).toBe(true);
  });

  it('shows an intermediate 1-char value as not-a-country, not as the old data', async () => {
    mount();
    await resolve("DE", de); await shown();
    switchTo('E');
    expect(screen.queryAllByDisplayValue("a13-en")).toHaveLength(0);
    expect(screen.getByText('Enter a two-letter country code.')).toBeTruthy();
  });

  it('switching back to an already-loaded country does not flash another one', async () => {
    mount();
    await resolve("DE", de); await shown();
    switchTo('EN');
    await resolve('EN', empty('EN'));
    switchTo('DE');
    // DE is cached, so it may show immediately, but only ever DE's own data.
    await waitFor(() => expect(screen.getAllByDisplayValue("a13-en").length).toBeGreaterThan(0));
  });

  it('asks before switching country with unsaved edits, and Stay keeps the country and the draft', async () => {
    mount();
    await resolve("DE", de); await shown();
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    switchTo('EN');
    expect(screen.getByRole('dialog', { name: 'Unsaved changes' })).toBeTruthy();
    expect(country().value).toBe('DE');
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(country().value).toBe('DE');
    expect((screen.getAllByRole('checkbox')[0] as HTMLInputElement).checked).toBe(false);
  });

  it('Discard changes switches country', async () => {
    mount();
    await resolve("DE", de); await shown();
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    switchTo('EN');
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(country().value).toBe('EN');
    await resolve('EN', empty('EN'));
    await waitFor(() => expect(screen.queryAllByDisplayValue("a13-en")).toHaveLength(0));
  });
});
