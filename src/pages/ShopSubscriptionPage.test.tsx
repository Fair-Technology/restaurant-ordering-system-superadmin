// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CanWriteContext } from '../auth/platformAccess';

type Sub = Record<string, unknown>;
let subscription: Sub;
let entitlements: Sub;

const setLimit = vi.fn();
const clearLimit = vi.fn();
const overridePlan = vi.fn();
const unwrapped = () => ({ unwrap: () => Promise.resolve({}) });

vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => {} }));
vi.mock('../services/api', () => ({
  useGetShopByIdQuery: () => ({ data: { name: 'Ma Pasta' } }),
  useGetShopSubscriptionQuery: () => ({
    isLoading: false,
    isError: false,
    isFetching: false,
    data: { subscription, plan: { id: 'p1', name: 'Starter' }, entitlements },
  }),
  useGetPlansQuery: () => ({
    data: { plans: [{ id: 'p1', name: 'Starter', internalKey: 'basic' }, { id: 'p2', name: 'Pro', internalKey: 'pro' }] },
  }),
  useOverrideShopSubscriptionMutation: () => [overridePlan, { isLoading: false }],
  useSetLimitOverrideMutation: () => [setLimit, { isLoading: false }],
  useClearLimitOverrideMutation: () => [clearLimit, { isLoading: false }],
}));

import { ShopSubscriptionPage } from './ShopSubscriptionPage';

function renderPage(canWrite: boolean) {
  return render(
    <CanWriteContext.Provider value={canWrite}>
      <MemoryRouter initialEntries={['/shops/s1/subscription']}>
        <Routes>
          <Route path="/shops/:shopId/subscription" element={<ShopSubscriptionPage />} />
        </Routes>
      </MemoryRouter>
    </CanWriteContext.Provider>,
  );
}

beforeEach(() => {
  subscription = { planId: 'p1', status: 'free', planSource: 'default', limitOverride: null };
  entitlements = { planId: 'p1', limitOverrideActive: false };
  setLimit.mockReset().mockImplementation(unwrapped);
  clearLimit.mockReset().mockImplementation(unwrapped);
  overridePlan.mockReset().mockImplementation(unwrapped);
});
afterEach(cleanup);

describe('ShopSubscriptionPage summary', () => {
  it('uses plain wording for status and source, not raw enum values', () => {
    renderPage(true);
    expect(screen.getByText('Free plan')).toBeTruthy();
    expect(screen.getByText(/this is the plan's default/i)).toBeTruthy();
    expect(screen.queryByText('free')).toBeNull();
    expect(screen.queryByText('default')).toBeNull();
  });

  it('describes an overridden plan in one line and drops absent overrides', () => {
    subscription = {
      ...subscription,
      status: 'active',
      planSource: 'superadmin_override',
      overriddenBy: 'ops@x.io',
      overrideReason: 'partner trial',
    };
    renderPage(true);
    expect(screen.getByText('Active subscription')).toBeTruthy();
    expect(screen.getByText(/this was manually overridden/i)).toBeTruthy();
    expect(screen.getByText('Overridden by ops@x.io, partner trial')).toBeTruthy();
    expect(screen.queryByText(/Limits overridden/)).toBeNull();
    expect(screen.queryByText(/No limit override/)).toBeNull();
  });
});

describe('write access', () => {
  it('shows no buttons or forms to read-only operators', () => {
    renderPage(false);
    expect(screen.queryByRole('button', { name: '+ Override plan' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Override limit' })).toBeNull();
    expect(screen.queryByLabelText('Reason (required)')).toBeNull();
  });

  it('shows both buttons, and no open form, to writers', () => {
    renderPage(true);
    expect(screen.getByRole('button', { name: '+ Override plan' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '+ Override limit' })).toBeTruthy();
    expect(screen.queryByLabelText('Reason (required)')).toBeNull();
  });
});

describe('plan override form', () => {
  it('opens on click and Cancel closes it without submitting', () => {
    renderPage(true);
    fireEvent.click(screen.getByRole('button', { name: '+ Override plan' }));
    fireEvent.change(screen.getByLabelText('Reason (required)'), { target: { value: 'typed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Reason (required)')).toBeNull();
    expect(overridePlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '+ Override plan' }));
    expect((screen.getByLabelText('Reason (required)') as HTMLInputElement).value).toBe('');
  });
});

describe('limit override form', () => {
  it('Unlimited disables the number, previews "Unlimited" and submits -1', async () => {
    renderPage(true);
    fireEvent.click(screen.getByRole('button', { name: '+ Override limit' }));
    const value = screen.getByLabelText('Value') as HTMLInputElement;
    fireEvent.change(value, { target: { value: '12' } });
    fireEvent.click(screen.getByLabelText('Unlimited'));
    expect(value.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Reason (required)'), { target: { value: 'launch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set Limit Override' }));
    expect(screen.getByText('Value: Unlimited')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await vi.waitFor(() => expect(setLimit).toHaveBeenCalledTimes(1));
    expect(setLimit.mock.calls[0][0].setLimitOverrideRequestDto.limits).toEqual([
      { key: 'ORDERS_PER_MONTH', value: -1 },
    ]);
    await vi.waitFor(() => expect(screen.queryByLabelText('Reason (required)')).toBeNull());
  });

  it('requires a number when Unlimited is not ticked, and Cancel closes the form', () => {
    renderPage(true);
    fireEvent.click(screen.getByRole('button', { name: '+ Override limit' }));
    fireEvent.change(screen.getByLabelText('Reason (required)'), { target: { value: 'r' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set Limit Override' }));
    expect(screen.getByText('Enter a whole number, 0 or higher')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Value')).toBeNull();
    expect(setLimit).not.toHaveBeenCalled();
  });
});

describe('existing limit override', () => {
  beforeEach(() => {
    subscription = {
      ...subscription,
      limitOverride: { limits: [{ key: 'ORDERS_PER_MONTH', value: -1 }], reason: 'goodwill', expiresAt: null },
    };
    entitlements = { planId: 'p1', limitOverrideActive: true };
  });

  it('is listed compactly and Remove works for writers', async () => {
    renderPage(true);
    expect(screen.getByText('Limits overridden: Orders per month: unlimited')).toBeTruthy();
    expect(screen.getByText(/goodwill/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await vi.waitFor(() => expect(clearLimit).toHaveBeenCalledWith({ shopId: 's1' }));
  });

  it('hides Remove from read-only operators but still shows the override', () => {
    renderPage(false);
    expect(screen.getByText('Limits overridden: Orders per month: unlimited')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  });
});
