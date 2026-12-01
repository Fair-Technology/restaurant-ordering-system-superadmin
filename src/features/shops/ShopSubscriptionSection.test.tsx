// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CanWriteContext } from '../../auth/platformAccess';

type Sub = Record<string, unknown>;
let subscription: Sub;
let entitlements: Sub;

const setLimit = vi.fn();
const clearLimit = vi.fn();
const overridePlan = vi.fn();
const removeOverride = vi.fn();
let usage: { acceptedOrderCount: number };
const unwrapped = () => ({ unwrap: () => Promise.resolve({}) });

vi.mock('../../services/api', () => ({
  useGetShopByIdQuery: () => ({ data: { name: 'Ma Pasta' } }),
  useGetShopSubscriptionQuery: () => ({
    isLoading: false,
    isError: false,
    isFetching: false,
    data: { subscription, plan: { id: 'p1', name: 'Starter' }, entitlements },
  }),
  useGetPlansQuery: () => ({
    data: {
      plans: [
        { id: 'p0', name: 'Free', internalKey: 'free', sortOrder: 0, isDefault: true, limits: [{ key: 'ORDERS_PER_MONTH', value: 50 }] },
        { id: 'p1', name: 'Starter', internalKey: 'basic', sortOrder: 1, isDefault: false, limits: [{ key: 'ORDERS_PER_MONTH', value: 100 }] },
        { id: 'p2', name: 'Pro', internalKey: 'pro', sortOrder: 2, isDefault: false, limits: [{ key: 'ORDERS_PER_MONTH', value: -1 }] },
      ],
    },
  }),
  useGetShopUsageQuery: () => ({ data: { usage: usage } }),
  useRemoveShopSubscriptionOverrideMutation: () => [removeOverride, { isLoading: false }],
  useOverrideShopSubscriptionMutation: () => [overridePlan, { isLoading: false }],
  useSetLimitOverrideMutation: () => [setLimit, { isLoading: false }],
  useClearLimitOverrideMutation: () => [clearLimit, { isLoading: false }],
}));

import { ShopSubscriptionSection } from './ShopSubscriptionSection';

function renderPage(canWrite: boolean) {
  return render(
    <CanWriteContext.Provider value={canWrite}>
      <ShopSubscriptionSection shopId="s1" />
    </CanWriteContext.Provider>,
  );
}

beforeEach(() => {
  subscription = { planId: 'p1', status: 'free', planSource: 'default', limitOverride: null };
  entitlements = { planId: 'p1', limitOverrideActive: false };
  setLimit.mockReset().mockImplementation(unwrapped);
  clearLimit.mockReset().mockImplementation(unwrapped);
  overridePlan.mockReset().mockImplementation(unwrapped);
  removeOverride.mockReset().mockImplementation(unwrapped);
  usage = { acceptedOrderCount: 0 };
});
afterEach(cleanup);

describe('ShopSubscriptionSection summary', () => {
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
      updatedAt: '2026-01-15T00:00:00.000Z',
    };
    renderPage(true);
    expect(screen.getByText('Assigned by hand')).toBeTruthy();
    expect(screen.queryByText('Active subscription')).toBeNull();
    expect(screen.getByText('Assigned by ops@x.io on 15 Jan 2026 - partner trial')).toBeTruthy();
    expect(screen.getByText('No end date')).toBeTruthy();
    expect(screen.queryByText(/Billing paused/)).toBeNull();
    expect(screen.queryByText(/Limits overridden/)).toBeNull();
    expect(screen.queryByText(/No limit override/)).toBeNull();
  });
});

describe('assignment details', () => {
  beforeEach(() => {
    subscription = {
      ...subscription,
      status: 'active',
      planSource: 'superadmin_override',
      overriddenBy: 'user-123',
      overrideReason: 'trial',
      updatedAt: '2026-01-15T00:00:00.000Z',
    };
  });

  it('shows the resolved operator name instead of the raw id', () => {
    subscription = { ...subscription, overriddenByLabel: 'Jane Ops' };
    renderPage(true);
    expect(screen.getByText('Assigned by Jane Ops on 15 Jan 2026 - trial')).toBeTruthy();
    expect(screen.queryByText(/user-123/)).toBeNull();
  });

  it('falls back to the raw id when the label is null', () => {
    subscription = { ...subscription, overriddenByLabel: null };
    renderPage(true);
    expect(screen.getByText('Assigned by user-123 on 15 Jan 2026 - trial')).toBeTruthy();
  });

  it('shows the normal status chip and red note once the assignment has expired', () => {
    subscription = { ...subscription, status: 'free' };
    entitlements = { ...entitlements, planOverrideExpired: true };
    renderPage(true);
    expect(screen.getByText('Free plan')).toBeTruthy();
    expect(screen.queryByText('Assigned by hand')).toBeNull();
    expect(screen.getByText('(assignment expired)')).toBeTruthy();
  });

  it('describes a Stripe-billed plan', () => {
    subscription = { ...subscription, planSource: 'billing' };
    renderPage(true);
    expect(screen.getByText(/Billed through Stripe\./)).toBeTruthy();
    expect(screen.queryByText(/Assigned by /)).toBeNull();
  });
});

describe('write access', () => {
  it('shows no buttons or forms to read-only operators', () => {
    renderPage(false);
    expect(screen.queryByRole('button', { name: '+ Assign plan' })).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Override limit' })).toBeNull();
    expect(screen.queryByLabelText('Reason (required)')).toBeNull();
  });

  it('shows both buttons, and no open form, to writers', () => {
    renderPage(true);
    expect(screen.getByRole('button', { name: '+ Assign plan' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '+ Override limit' })).toBeTruthy();
    expect(screen.queryByLabelText('Reason (required)')).toBeNull();
  });
});

describe('plan override form', () => {
  it('opens on click and Cancel closes it without submitting', () => {
    renderPage(true);
    fireEvent.click(screen.getByRole('button', { name: '+ Assign plan' }));
    fireEvent.change(screen.getByLabelText('Reason (required)'), { target: { value: 'typed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Reason (required)')).toBeNull();
    expect(overridePlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '+ Assign plan' }));
    expect((screen.getByLabelText('Reason (required)') as HTMLInputElement).value).toBe('');
  });

  it('has no preselected duration, no date input, and blocks submit until one is chosen', () => {
    renderPage(true);
    fireEvent.click(screen.getByRole('button', { name: '+ Assign plan' }));
    const duration = screen.getByLabelText('Duration') as HTMLSelectElement;
    expect(duration.value).toBe('');
    expect(screen.queryByLabelText(/Expires At/)).toBeNull();
    expect(screen.getByText(/This override is free for the shop/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Plan'), { target: { value: 'p2' } });
    fireEvent.change(screen.getByLabelText('Reason (required)'), { target: { value: 'r' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.getByText('Please select a duration')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(overridePlan).not.toHaveBeenCalled();
  });

  it('shows the end date note and submits duration', async () => {
    renderPage(true);
    fireEvent.click(screen.getByRole('button', { name: '+ Assign plan' }));
    fireEvent.change(screen.getByLabelText('Duration'), { target: { value: 'unlimited' } });
    expect(screen.getByText('No end date — stays until removed.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Duration'), { target: { value: '1_month' } });
    expect(screen.getByText(/^Ends /)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Plan'), { target: { value: 'p2' } });
    fireEvent.change(screen.getByLabelText('Reason (required)'), { target: { value: ' trial ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await vi.waitFor(() => expect(overridePlan).toHaveBeenCalledTimes(1));
    expect(overridePlan.mock.calls[0][0]).toEqual({
      shopId: 's1',
      overrideShopSubscriptionRequestDto: { planId: 'p2', overrideReason: 'trial', duration: '1_month' },
    });
  });

  it('only offers the plan in force or higher', () => {
    entitlements = { planId: 'p1', limitOverrideActive: false };
    renderPage(true);
    fireEvent.click(screen.getByRole('button', { name: '+ Assign plan' }));
    const options = Array.from((screen.getByLabelText('Plan') as HTMLSelectElement).options).map((o) => o.textContent);
    expect(options).toEqual(['Select a plan…', 'Starter (basic)', 'Pro (pro)']);
  });
});

describe('remove assigned plan', () => {
  beforeEach(() => {
    subscription = {
      ...subscription,
      status: 'active',
      planSource: 'superadmin_override',
      overriddenBy: 'ops@x.io',
      overrideReason: 'trial',
      overrideExpiresAt: null,
      planBeforeOverride: 'p1',
      billingSubscriptionId: 'sub_1',
    };
    entitlements = { planId: 'p2', limitOverrideActive: false };
  });

  it('is absent when the plan is not overridden', () => {
    subscription = { ...subscription, planSource: 'billing' };
    renderPage(true);
    expect(screen.queryByRole('button', { name: 'Remove assigned plan' })).toBeNull();
  });

  it('is hidden from read-only operators, who still see the override details', () => {
    renderPage(false);
    expect(screen.getByText(/Assigned by ops@x.io/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows no Billing paused line when there is no end date', () => {
    renderPage(true);
    expect(screen.queryByText(/Billing paused/)).toBeNull();
  });

  it('shows Free until and Billing paused until when an end date is set', () => {
    subscription = { ...subscription, overrideExpiresAt: '2027-03-10T00:00:00.000Z' };
    renderPage(true);
    expect(screen.getByText('Free until 10 Mar 2027')).toBeTruthy();
    expect(screen.getByText('Billing paused until 10 Mar 2027')).toBeTruthy();
  });

  it('confirms with the revert plan, billing note and order-limit warning, then removes', async () => {
    usage = { acceptedOrderCount: 120 };
    renderPage(true);
    fireEvent.click(screen.getByRole('button', { name: 'Remove assigned plan' }));
    expect(removeOverride).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('return to Starter');
    expect(dialog.textContent).toContain('Billing resumes immediately, with no back-charge');
    expect(dialog.textContent).toContain('already used 120 of 100 orders allowed this month on Starter');
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await vi.waitFor(() => expect(removeOverride).toHaveBeenCalledWith({ shopId: 's1' }));
  });

  it('falls back to the default plan, omits billing and warning when not applicable', () => {
    subscription = { ...subscription, planBeforeOverride: null, billingSubscriptionId: null };
    usage = { acceptedOrderCount: 10 };
    renderPage(true);
    fireEvent.click(screen.getByRole('button', { name: 'Remove assigned plan' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('return to Free');
    expect(dialog.textContent).not.toMatch(/billing/i);
    expect(dialog.textContent).not.toContain('already used');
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
