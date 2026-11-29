// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const useGetPlanPricingQuery = vi.fn();
const useGetPlanQuery = vi.fn();
const setPricingMock = vi.fn();
vi.mock('../services/api', () => ({
  useGetPlanPricingQuery: (...args: unknown[]) => useGetPlanPricingQuery(...args),
  useGetPlanQuery: (...args: unknown[]) => useGetPlanQuery(...args),
  useSetPlanPricingMutation: () => [(...a: unknown[]) => setPricingMock(...a), { isLoading: false }],
  useGetShopByIdQuery: () => ({ data: undefined }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));

// useBlocker needs a data router; these tests render under MemoryRouter, and no jsdom event can
// drive beforeunload/blocker here, so the guard hook is stubbed (its wiring is covered by typecheck + manual use).
vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));

import { PlanPricingPage } from './PlanPricingPage';

function setup(pricing: unknown[], isDefault = false) {
  useGetPlanQuery.mockReturnValue({ data: { plan: { name: 'Pro', isDefault } } });
  useGetPlanPricingQuery.mockReturnValue({ data: pricing, isLoading: false });
  render(
    <MemoryRouter initialEntries={['/plans/p1/pricing']}>
      <Routes>
        <Route path="/plans/:planId/pricing" element={<PlanPricingPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function rowFor(currency: string): HTMLElement {
  return screen.getByText(currency).parentElement as HTMLElement;
}

describe('PlanPricingPage summary rows', () => {
  beforeEach(() => {
    useGetPlanPricingQuery.mockReset();
    useGetPlanQuery.mockReset();
  });
  afterEach(cleanup);

  it('shows "Not configured" (not 0.00) for a currency with no pricing row', () => {
    setup([]);
    const row = rowFor('EUR');
    expect(within(row).getByText('Not configured')).toBeTruthy();
    expect(row.textContent).not.toContain('0.00');
  });

  it('shows the saved monthly price, and no yearly price when yearly is 0', () => {
    setup([{ currency: 'EUR', monthlyAmountCents: 1999, yearlyAmountCents: 0 }]);
    const row = rowFor('EUR');
    expect(within(row).getByText('19.99')).toBeTruthy();
    expect(row.textContent).not.toContain('Not configured');
    expect(row.textContent).not.toContain('/yr');
    expect(row.textContent).not.toContain('0.00');
    // Other currencies stay unconfigured.
    expect(within(rowFor('AUD')).getByText('Not configured')).toBeTruthy();
  });

  it('shows the yearly price when the saved row has one', () => {
    setup([{ currency: 'USD', monthlyAmountCents: 1999, yearlyAmountCents: 19900 }]);
    const row = rowFor('USD');
    expect(within(row).getByText('199.00')).toBeTruthy();
    expect(row.textContent).toContain('/yr');
  });

  it('shows "Free" for the free/default plan regardless of pricing rows', () => {
    setup([{ currency: 'EUR', monthlyAmountCents: 1999, yearlyAmountCents: 0 }], true);
    expect(within(rowFor('EUR')).getByText('Free')).toBeTruthy();
    expect(within(rowFor('AUD')).getByText('Free')).toBeTruthy();
    expect(screen.queryByText('Not configured')).toBeNull();
  });
});

describe('PlanPricingPage save guard', () => {
  afterEach(cleanup);

  function open() {
    useGetPlanQuery.mockReturnValue({ data: { plan: { name: 'Pro', isDefault: false } } });
    useGetPlanPricingQuery.mockReturnValue({ data: [], isLoading: false });
    render(
      <MemoryRouter initialEntries={['/plans/p1/pricing']}>
        <Routes>
          <Route path="/plans/:planId/pricing" element={<PlanPricingPage />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(within(rowFor('EUR')).getByText('Edit'));
  }
  const save = () => screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;
  const monthly = () => screen.getByText('Monthly Price').nextElementSibling as HTMLInputElement;

  it('disables Save until the row changes, and again when reverted', () => {
    open();
    expect(save().disabled).toBe(true);
    fireEvent.change(monthly(), { target: { value: '9.99' } });
    expect(save().disabled).toBe(false);
    expect(screen.getByText('Not saved yet')).toBeTruthy();
    fireEvent.change(monthly(), { target: { value: '0.00' } });
    expect(save().disabled).toBe(true);
  });

  it('confirms with the change list, and keeps the draft when the save fails', async () => {
    setPricingMock.mockReturnValue({ unwrap: () => Promise.reject({ data: { error: 'Nope' } }) });
    open();
    fireEvent.change(monthly(), { target: { value: '9.99' } });
    fireEvent.click(save());
    expect(screen.getByText('Save EUR pricing?')).toBeTruthy();
    expect(screen.getByText('Monthly price: (not set) → €9.99')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(screen.getByText('Nope')).toBeTruthy());
    expect(monthly().value).toBe('9.99');
  });
});
