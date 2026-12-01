// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { addPlan, fail, mocks, resetMocks } from './planPanelMocks';
import { loc, renderAt } from './planPanelRender';

vi.mock('../../auth/platformAccess', async () => {
  const k = await import('./planPanelMocks');
  return { useCanWrite: () => k.mocks.canWrite };
});
vi.mock('../../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../../services/api', async () => (await import('./planPanelMocks')).apiMock());

const URL = '/plans?plan=p1&section=pricing';
const rowFor = (currency: string) => screen.getByText(currency).parentElement as HTMLElement;
const save = () => screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;
const monthly = () => screen.getByText('Monthly Price').nextElementSibling as HTMLInputElement;
const navButton = (label: string) => within(screen.getByRole('navigation', { name: 'Plan sections' })).getByRole('button', { name: new RegExp(label) });

let confirmSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetMocks();
  confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  confirmSpy.mockRestore();
});

describe('Pricing section summary rows (ported from the old Pricing page)', () => {
  it('shows "Not configured" (not 0.00) for a currency with no pricing row', () => {
    addPlan();
    renderAt(URL);
    const row = rowFor('EUR');
    expect(within(row).getByText('Not configured')).toBeTruthy();
    expect(row.textContent).not.toContain('0.00');
  });

  it('shows the saved monthly price, and no yearly price when yearly is 0', () => {
    addPlan();
    mocks.pricing = [{ currency: 'EUR', monthlyAmountCents: 1999, yearlyAmountCents: 0 }];
    renderAt(URL);
    const row = rowFor('EUR');
    expect(within(row).getByText('19.99')).toBeTruthy();
    expect(row.textContent).not.toContain('Not configured');
    expect(row.textContent).not.toContain('/yr');
  });

  it('shows the yearly price when the saved row has one', () => {
    addPlan();
    mocks.pricing = [{ currency: 'USD', monthlyAmountCents: 1999, yearlyAmountCents: 19900 }];
    renderAt(URL);
    expect(within(rowFor('USD')).getByText('199.00')).toBeTruthy();
    expect(rowFor('USD').textContent).toContain('/yr');
  });

  it('shows "Free" for the default plan regardless of pricing rows, with no Edit buttons', () => {
    addPlan({ isDefault: true });
    mocks.pricing = [{ currency: 'EUR', monthlyAmountCents: 1999, yearlyAmountCents: 0 }];
    renderAt(URL);
    expect(within(rowFor('EUR')).getByText('Free')).toBeTruthy();
    expect(screen.queryByText('Not configured')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.getByText(/Free plan pricing is locked at 0/)).toBeTruthy();
  });

  it('has no page heading or breadcrumb of its own, and no Discard/Save footer', () => {
    addPlan();
    renderAt(URL);
    expect(screen.queryByText(/^Pricing — /)).toBeNull();
    expect(screen.queryByText('← Plans')).toBeNull();
    expect(document.querySelector('footer')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Pro' })).toBeTruthy();
  });

  it('shows a retry control instead of empty rows when pricing fails to load', () => {
    addPlan();
    mocks.pricingError = true;
    renderAt(URL);
    expect(screen.getByText('Failed to load pricing. Please try again.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(mocks.refetch).toHaveBeenCalled();
    expect(screen.queryByText('Not configured')).toBeNull();
  });
});

describe('Pricing nav status line', () => {
  it('reads "1 currency" (one opened country), and "Free" on the default plan', () => {
    addPlan();
    addPlan({ id: 'free', name: 'Free', internalKey: 'free', isDefault: true });
    const { router } = renderAt('/plans?plan=p1');
    expect(navButton('Pricing').textContent).toContain('1 currency');
    router.navigate('/plans?plan=free');
    return waitFor(() => expect(navButton('Pricing').textContent).toContain('Free'));
  });
});

describe('Pricing rows for currencies that are not offered', () => {
  it('lists only the opened currency when nothing else is saved', () => {
    addPlan();
    renderAt(URL);
    expect(screen.queryByText('AUD')).toBeNull();
    expect(screen.queryByText('Not offered')).toBeNull();
  });

  it('keeps a saved non-EUR price visible with a "Not offered" note', () => {
    addPlan();
    mocks.pricing = [{ currency: 'GBP', monthlyAmountCents: 500, yearlyAmountCents: 0 }];
    renderAt(URL);
    expect(within(rowFor('GBP')).getByText('5.00')).toBeTruthy();
    expect(within(rowFor('GBP')).getByText('Not offered')).toBeTruthy();
    expect(within(rowFor('EUR')).queryByText('Not offered')).toBeNull();
  });

  it('can still edit and save a not-offered price', async () => {
    addPlan();
    mocks.pricing = [{ currency: 'GBP', monthlyAmountCents: 500, yearlyAmountCents: 0 }];
    renderAt(URL);
    fireEvent.click(within(rowFor('GBP')).getByText('Edit'));
    fireEvent.change(monthly(), { target: { value: '6.00' } });
    fireEvent.click(save());
    expect(screen.getByText('Save GBP pricing?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(mocks.setPricing).toHaveBeenCalled());
    expect(mocks.setPricing).toHaveBeenCalledWith({
      planId: 'p1',
      setPlanPricingRequestDto: { currency: 'GBP', monthlyAmountCents: 600, yearlyAmountCents: 0, billingPriceIdMonthly: null, billingPriceIdYearly: null },
    });
  });

  it('a read-only operator sees the not-offered price but no Edit button', () => {
    addPlan();
    mocks.canWrite = false;
    mocks.pricing = [{ currency: 'GBP', monthlyAmountCents: 500, yearlyAmountCents: 0 }];
    renderAt(URL);
    expect(within(rowFor('GBP')).getByText('5.00')).toBeTruthy();
    expect(within(rowFor('GBP')).getByText('Not offered')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });
});

describe('Pricing row save guard (ported)', () => {
  function open() {
    addPlan();
    const r = renderAt(URL);
    fireEvent.click(within(rowFor('EUR')).getByText('Edit'));
    return r;
  }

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
    mocks.setPricing = vi.fn(() => fail('Nope'));
    open();
    fireEvent.change(monthly(), { target: { value: '9.99' } });
    fireEvent.click(save());
    expect(screen.getByText('Save EUR pricing?')).toBeTruthy();
    expect(screen.getByText('Monthly price: (not set) → €9.99')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(screen.getByText('Nope')).toBeTruthy());
    expect(monthly().value).toBe('9.99');
  });

  it('a confirmed save sends the row for this plan and currency', async () => {
    open();
    fireEvent.change(monthly(), { target: { value: '9.99' } });
    fireEvent.click(save());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(mocks.setPricing).toHaveBeenCalled());
    expect(mocks.setPricing).toHaveBeenCalledWith({
      planId: 'p1',
      setPlanPricingRequestDto: { currency: 'EUR', monthlyAmountCents: 999, yearlyAmountCents: 0, billingPriceIdMonthly: null, billingPriceIdYearly: null },
    });
  });

  it('Escape with a pricing confirmation open does not close the panel', () => {
    const { router } = open();
    fireEvent.change(monthly(), { target: { value: '9.99' } });
    fireEvent.click(save());
    fireEvent.keyDown(save(), { key: 'Escape' });
    expect(loc(router)).toBe(URL);
  });

  it('an edited row guards closing the panel and switching section', () => {
    const { router } = open();
    fireEvent.change(monthly(), { target: { value: '9.99' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close plan panel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(loc(router)).toBe(URL);
    fireEvent.click(navButton('Details'));
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(loc(router)).toBe(URL);
  });

  it('closing with an untouched (expanded) row does not ask', async () => {
    const { router } = open();
    fireEvent.click(screen.getByRole('button', { name: 'Close plan panel' }));
    await waitFor(() => expect(loc(router)).toBe('/plans'));
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
