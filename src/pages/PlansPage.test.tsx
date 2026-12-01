// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { addPlan, basePlan, mocks, resetMocks } from '../features/plans/planPanelMocks';
import { loc, renderAt } from '../features/plans/planPanelRender';

vi.mock('../auth/platformAccess', async () => {
  const k = await import('../features/plans/planPanelMocks');
  return { useCanWrite: () => k.mocks.canWrite };
});
vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../services/api', async () => (await import('../features/plans/planPanelMocks')).apiMock());

beforeEach(resetMocks);
afterEach(cleanup);

const rowOf = (name: string) => screen.getAllByText(name).map((e) => e.closest('tr')).find(Boolean) as HTMLElement;
const lastPlan = (limits: { key: string; value: number }[], id = 'x') => ({ ...basePlan, id, name: `Plan ${id}`, internalKey: id, limits });

describe('PlansPage Limits column', () => {
  it('renders human labels joined by " · " instead of raw enum keys', () => {
    addPlan(lastPlan([{ key: 'ORDERS_PER_MONTH', value: 30 }, { key: 'STAFF_ACCOUNTS', value: 5 }], 'a'));
    renderAt('/plans');
    const text = document.body.textContent ?? '';
    expect(text).toContain('Orders per month: 30 · Staff accounts: 5');
    expect(text).not.toContain('ORDERS_PER_MONTH');
    expect(text).not.toContain('STAFF_ACCOUNTS');
  });

  it('shows ∞ for -1, falls back to the raw key when unknown, and — when empty', () => {
    addPlan(lastPlan([{ key: 'ORDERS_PER_MONTH', value: -1 }, { key: 'FUTURE_KEY', value: 2 }], 'b'));
    addPlan(lastPlan([], 'c'));
    renderAt('/plans');
    expect(document.body.textContent).toContain('Orders per month: ∞ · FUTURE_KEY: 2');
    expect(Array.from(document.querySelectorAll('td')).some((td) => td.textContent === '—')).toBe(true);
  });
});

describe('PlansPage phone cards', () => {
  it('lists every plan with Default/Visible chips and the same limits text', () => {
    addPlan({ ...lastPlan([{ key: 'ORDERS_PER_MONTH', value: -1 }, { key: 'STAFF_ACCOUNTS', value: 5 }], 'a'), isDefault: true });
    addPlan({ ...lastPlan([], 'b'), isVisible: false });
    renderAt('/plans');
    const cards = screen.getByTestId('plans-cards');
    const a = cards.querySelector('[data-testid="plan-card-a"]') as HTMLElement;
    const b = cards.querySelector('[data-testid="plan-card-b"]') as HTMLElement;
    expect(a.textContent).toContain('Default');
    expect(a.textContent).toContain('Visible');
    expect(a.textContent).toContain('Orders per month: ∞ · Staff accounts: 5');
    expect(b.textContent).not.toContain('Default');
    expect(b.textContent).toContain('Hidden');
    expect(b.textContent).toContain('No limits');
  });
});

describe('PlansPage side panel', () => {
  beforeEach(() => {
    addPlan();
    addPlan({ id: 'p2', name: 'Plus', internalKey: 'plus' });
  });

  it('starts closed', () => {
    renderAt('/plans');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('clicking a row opens that plan on Details', async () => {
    const { router } = renderAt('/plans');
    fireEvent.click(rowOf('Plus'));
    await waitFor(() => expect(loc(router)).toBe('/plans?plan=p2&section=details'));
    const dialog = screen.getByRole('dialog', { name: 'Plan: Plus' });
    expect(dialog).toBeTruthy();
    expect((screen.getByPlaceholderText('Plan name') as HTMLInputElement).value).toBe('Plus');
  });

  it('Enter on a focused row opens it; Enter on something inside the row does not', async () => {
    const { router } = renderAt('/plans');
    const row = rowOf('Pro');
    expect(row.tabIndex).toBe(0);
    fireEvent.keyDown(row.querySelector('td')!, { key: 'Enter' });
    expect(loc(router)).toBe('/plans');
    fireEvent.keyDown(row, { key: 'Enter' });
    await waitFor(() => expect(loc(router)).toBe('/plans?plan=p1&section=details'));
    expect(screen.getByRole('dialog', { name: 'Plan: Pro' })).toBeTruthy();
  });

  it('deep link ?plan=<id>&section=pricing opens directly on Pricing', () => {
    renderAt('/plans?plan=p1&section=pricing');
    expect(screen.getByRole('dialog', { name: 'Plan: Pro' })).toBeTruthy();
    expect(screen.getAllByText('Not configured')).toHaveLength(6);
    expect(screen.queryByPlaceholderText('Plan name')).toBeNull();
    expect(screen.getByRole('button', { name: /Pricing/ }).getAttribute('aria-current')).toBe('page');
  });

  it('an unknown section falls back to Details', () => {
    renderAt('/plans?plan=p1&section=bogus');
    expect(screen.getByPlaceholderText('Plan name')).toBeTruthy();
  });

  it('old /plans/:id and /plans/:id/pricing URLs redirect into the panel', async () => {
    const a = renderAt('/plans/p1');
    await waitFor(() => expect(loc(a.router)).toBe('/plans?plan=p1&section=details'));
    expect(screen.getByPlaceholderText('Plan name')).toBeTruthy();
    cleanup();
    const b = renderAt('/plans/p2/pricing');
    await waitFor(() => expect(loc(b.router)).toBe('/plans?plan=p2&section=pricing'));
    expect(screen.getByRole('dialog', { name: 'Plan: Plus' })).toBeTruthy();
  });

  it('the section nav switches sections in the URL (replace, so Back leaves the panel)', async () => {
    const { router } = renderAt('/plans');
    fireEvent.click(rowOf('Pro'));
    await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Pricing/ }));
    await waitFor(() => expect(loc(router)).toBe('/plans?plan=p1&section=pricing'));
    await router.navigate(-1);
    await waitFor(() => expect(loc(router)).toBe('/plans'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closing returns to the list, restores focus to the row, and leaves the create form as it was', async () => {
    const { router } = renderAt('/plans');
    fireEvent.click(screen.getByRole('button', { name: '+ New Plan' }));
    fireEvent.change(screen.getByPlaceholderText('e.g. Pro'), { target: { value: 'Draft name' } });
    const row = rowOf('Pro');
    row.focus();
    fireEvent.click(row);
    await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Close plan panel' }));
    await waitFor(() => expect(loc(router)).toBe('/plans'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect((screen.getByPlaceholderText('e.g. Pro') as HTMLInputElement).value).toBe('Draft name');
    expect(document.activeElement).toBe(row);
  });

  it('an unknown plan id shows "Plan not found" inside the panel, over the intact list', () => {
    renderAt('/plans?plan=nope');
    expect(screen.getByText('Plan not found')).toBeTruthy();
    expect(rowOf('Pro')).toBeTruthy();
  });

  it('keeps no per-row Edit/Pricing links', () => {
    renderAt('/plans');
    expect(screen.queryByRole('link', { name: /Edit|Pricing/ })).toBeNull();
  });

  it('works for read-only operators (panel opens, no write controls)', () => {
    mocks.canWrite = false;
    renderAt('/plans?plan=p1');
    expect(screen.getByRole('dialog', { name: 'Plan: Pro' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
  });
});
