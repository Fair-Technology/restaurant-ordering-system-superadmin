// @vitest-environment jsdom
// Real data router (so the panel's unsaved-changes guard is real); the API hooks are faked.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { addPlan, fail, mocks, resetMocks } from './planPanelMocks';
import { loc, renderAt } from './planPanelRender';

vi.mock('../../auth/platformAccess', async () => {
  const k = await import('./planPanelMocks');
  return { useCanWrite: () => k.mocks.canWrite };
});
vi.mock('../../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../../services/api', async () => (await import('./planPanelMocks')).apiMock());

const URL = '/plans?plan=p1&section=details';
const nameInput = () => screen.getByPlaceholderText('Plan name') as HTMLInputElement;
const saveBtn = () => screen.getByRole('button', { name: 'Save changes' }) as HTMLButtonElement;
const discardBtn = () => screen.getByRole('button', { name: 'Discard' }) as HTMLButtonElement;
const panel = () => screen.getByRole('dialog', { name: /^Plan/ });

let confirmSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetMocks();
  confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  confirmSpy.mockRestore();
});

describe('plan panel load errors', () => {
  it('shows "Plan not found" with a way back and no retry on 404', () => {
    const { router } = renderAt('/plans?plan=missing');
    expect(within(panel()).getByText('Plan not found')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '← Plans' }));
    expect(loc(router)).toBe('/plans');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows "Failed to load plan" with a Try again control for a non-404 error', () => {
    mocks.loadError = { status: 500 };
    renderAt('/plans?plan=missing');
    expect(screen.getByText('Failed to load plan. Please try again.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(mocks.refetch).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '← Plans' })).toBeTruthy();
  });

  it('treats FETCH_ERROR as a generic error, not 404', () => {
    mocks.loadError = { status: 'FETCH_ERROR' };
    renderAt('/plans?plan=missing');
    expect(screen.queryByText('Plan not found')).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});

describe('plan panel header and section nav', () => {
  it('shows the plan name as title, the internal key as subtitle, and no status pill', () => {
    addPlan();
    renderAt(URL);
    expect(within(panel()).getByRole('heading', { name: 'Pro' })).toBeTruthy();
    expect(within(panel()).getByText('pro', { selector: 'header span' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Close plan panel' })).toBeTruthy();
  });

  it('Details status line reads Visible or Hidden', () => {
    addPlan();
    addPlan({ id: 'p2', name: 'Secret', internalKey: 'secret', isVisible: false });
    const { router } = renderAt(URL);
    const nav = () => within(screen.getByRole('navigation', { name: 'Plan sections' }));
    expect(nav().getByRole('button', { name: /Details/ }).textContent).toContain('Visible');
    expect(within(nav().getByRole('button', { name: /Details/ })).getByText('Visible').className).toContain('text-green-800');
    act(() => void router.navigate('/plans?plan=p2&section=details'));
    expect(nav().getByRole('button', { name: /Details/ }).textContent).toContain('Hidden');
  });

  it('read-only operators get no footer and disabled fields', () => {
    mocks.canWrite = false;
    addPlan();
    renderAt(URL);
    expect(document.querySelector('footer')).toBeNull();
    expect(nameInput().matches(':disabled')).toBe(true);
  });
});

describe('Details section: save guard and confirmation (ported from the old Edit Plan page)', () => {
  it('prefills the form and starts with Save and Discard disabled', () => {
    addPlan({ limits: [{ key: 'ORDERS_PER_MONTH', value: 30 }] });
    renderAt(URL);
    expect(nameInput().value).toBe('Pro');
    expect((screen.getByLabelText('Sort Order') as HTMLInputElement).value).toBe('1');
    expect((screen.getByLabelText('Limit 1 value') as HTMLInputElement).value).toBe('30');
    expect(saveBtn().disabled).toBe(true);
    expect(discardBtn().disabled).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('All changes saved');
  });

  it('disables Save until something changes, and again when reverted', () => {
    addPlan();
    renderAt(URL);
    fireEvent.change(nameInput(), { target: { value: 'Plus' } });
    expect(saveBtn().disabled).toBe(false);
    expect(screen.getByRole('status').textContent).toBe('Unsaved changes');
    fireEvent.change(nameInput(), { target: { value: 'Pro' } });
    expect(saveBtn().disabled).toBe(true);
  });

  it('Save opens the confirmation with the change list and does not send anything yet', () => {
    addPlan();
    renderAt(URL);
    fireEvent.change(nameInput(), { target: { value: 'Plus' } });
    fireEvent.click(saveBtn());
    expect(screen.getByText('Save plan changes?')).toBeTruthy();
    expect(screen.getByText('Name: "Pro" → "Plus"')).toBeTruthy();
    expect(screen.getByText('This changes the Pro plan for every restaurant subscribed to it.')).toBeTruthy();
    expect(mocks.updatePlan).not.toHaveBeenCalled();
  });

  it('Confirm sends the draft; Cancel keeps it without sending', async () => {
    addPlan();
    renderAt(URL);
    fireEvent.change(nameInput(), { target: { value: 'Plus' } });
    fireEvent.click(screen.getByLabelText('Visible in plan selector'));
    fireEvent.click(saveBtn());
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Save plan changes?')).toBeNull();
    expect(nameInput().value).toBe('Plus');
    expect(mocks.updatePlan).not.toHaveBeenCalled();

    fireEvent.click(saveBtn());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(screen.queryByText('Save plan changes?')).toBeNull());
    expect(mocks.updatePlan).toHaveBeenCalledWith({
      planId: 'p1',
      updatePlanRequestDto: { name: 'Plus', isVisible: false, sortOrder: 1, limits: [] },
    });
  });

  it('keeps the edits and shows the error when the save fails', async () => {
    mocks.updatePlan = vi.fn(() => fail('Nope'));
    addPlan();
    renderAt(URL);
    fireEvent.change(nameInput(), { target: { value: 'Plus' } });
    fireEvent.click(saveBtn());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(screen.getByText('Nope')).toBeTruthy());
    expect(nameInput().value).toBe('Plus');
  });

  it('Discard resets every field to the last saved values', () => {
    addPlan({ limits: [{ key: 'ORDERS_PER_MONTH', value: 30 }] });
    renderAt(URL);
    fireEvent.change(nameInput(), { target: { value: 'Plus' } });
    fireEvent.change(screen.getByLabelText('Limit 1 value'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Add Limit' }));
    fireEvent.click(discardBtn());
    expect(nameInput().value).toBe('Pro');
    expect((screen.getByLabelText('Limit 1 value') as HTMLInputElement).value).toBe('30');
    expect(screen.queryByLabelText('Limit 2 value')).toBeNull();
    expect(saveBtn().disabled).toBe(true);
  });

  it('adds and removes limit rows', () => {
    addPlan({ limits: [{ key: 'ORDERS_PER_MONTH', value: 30 }] });
    renderAt(URL);
    fireEvent.click(screen.getByRole('button', { name: '+ Add Limit' }));
    expect(screen.getByLabelText('Limit 2 value')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove limit 2' }));
    expect(screen.queryByLabelText('Limit 2 value')).toBeNull();
    expect(saveBtn().disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Remove limit 1' }));
    fireEvent.click(saveBtn());
    expect(screen.getByText(/Removed limit: Orders per month/)).toBeTruthy();
  });
});

describe('unsaved-changes guard (one guard for the whole panel)', () => {
  it('closing with Details edits asks first; declining stays open and keeps the edits', () => {
    addPlan();
    const { router } = renderAt(URL);
    fireEvent.change(nameInput(), { target: { value: 'Plus' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close plan panel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(screen.queryByRole('button', { name: 'Stay' })).toBeNull();
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(loc(router)).toBe(URL);
    expect(nameInput().value).toBe('Plus');
  });

  it('accepting closes the panel', async () => {
    addPlan();
    const { router } = renderAt(URL);
    fireEvent.change(nameInput(), { target: { value: 'Plus' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close plan panel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(confirmSpy).not.toHaveBeenCalled();
    await waitFor(() => expect(loc(router)).toBe('/plans'));
  });

  it('a clean panel closes without asking', async () => {
    addPlan();
    const { router } = renderAt(URL);
    fireEvent.click(screen.getByRole('button', { name: 'Close plan panel' }));
    await waitFor(() => expect(loc(router)).toBe('/plans'));
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('switching to another plan while dirty is guarded', () => {
    addPlan();
    addPlan({ id: 'p2', name: 'Plus', internalKey: 'plus' });
    const { router } = renderAt(URL);
    fireEvent.change(nameInput(), { target: { value: 'Edited' } });
    act(() => void router.navigate('/plans?plan=p2&section=details'));
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(loc(router)).toBe(URL);
  });

  it('switching section while Details is dirty is guarded; accepting discards the edits', async () => {
    addPlan();
    const { router } = renderAt(URL);
    fireEvent.change(nameInput(), { target: { value: 'Plus' } });
    fireEvent.click(screen.getByRole('button', { name: /Pricing/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(loc(router)).toBe(URL);
    fireEvent.click(screen.getByRole('button', { name: /Pricing/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(confirmSpy).not.toHaveBeenCalled();
    await waitFor(() => expect(loc(router)).toBe('/plans?plan=p1&section=pricing'));
    fireEvent.click(screen.getByRole('button', { name: /Details/ }));
    await waitFor(() => expect(nameInput().value).toBe('Pro'));
  });

  it('a saved plan is clean again, so closing does not ask', async () => {
    addPlan();
    const { router } = renderAt(URL);
    fireEvent.change(nameInput(), { target: { value: 'Pro' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close plan panel' }));
    await waitFor(() => expect(loc(router)).toBe('/plans'));
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});

describe('Details section: Unlimited checkbox per limit', () => {
  const valueInput = () => screen.getByLabelText('Limit 1 value') as HTMLInputElement;
  const unlimited = () => screen.getByLabelText('Limit 1 unlimited') as HTMLInputElement;

  it('a limit loaded as -1 renders ticked with a disabled input', () => {
    addPlan({ limits: [{ key: 'ORDERS_PER_MONTH', value: -1 }] });
    renderAt(URL);
    expect(unlimited().checked).toBe(true);
    expect(valueInput().disabled).toBe(true);
    expect(saveBtn().disabled).toBe(true);
  });

  it('ticking sets -1 on the wire; unticking restores the typed value', async () => {
    addPlan({ limits: [{ key: 'ORDERS_PER_MONTH', value: 30 }] });
    renderAt(URL);
    fireEvent.change(valueInput(), { target: { value: '45' } });
    fireEvent.click(unlimited());
    expect(unlimited().checked).toBe(true);
    expect(valueInput().disabled).toBe(true);
    expect(valueInput().value).toBe('45');
    fireEvent.click(saveBtn());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(mocks.updatePlan).toHaveBeenCalledWith({
        planId: 'p1',
        updatePlanRequestDto: { name: 'Pro', isVisible: true, sortOrder: 1, limits: [{ key: 'ORDERS_PER_MONTH', value: -1 }] },
      }),
    );
  });

  it('unticking restores the previously typed value, or 0 if none was typed', () => {
    addPlan({ limits: [{ key: 'ORDERS_PER_MONTH', value: 30 }, { key: 'STAFF_ACCOUNTS', value: -1 }] });
    renderAt(URL);
    fireEvent.click(unlimited());
    expect(valueInput().value).toBe('30');
    expect(unlimited().checked).toBe(true);
    fireEvent.click(unlimited());
    expect(valueInput().value).toBe('30');
    expect(valueInput().disabled).toBe(false);
    fireEvent.click(screen.getByLabelText('Limit 2 unlimited'));
    expect((screen.getByLabelText('Limit 2 value') as HTMLInputElement).value).toBe('0');
  });

  it('0 is a normal value: enabled and not unlimited', () => {
    addPlan({ limits: [{ key: 'ORDERS_PER_MONTH', value: 5 }] });
    renderAt(URL);
    fireEvent.change(valueInput(), { target: { value: '0' } });
    expect(valueInput().value).toBe('0');
    expect(valueInput().disabled).toBe(false);
    expect(unlimited().checked).toBe(false);
  });
});
