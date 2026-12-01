// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

const h = vi.hoisted(() => ({
  shops: [] as Record<string, unknown>[] | undefined,
  isError: false,
  refetch: vi.fn(),
}));

vi.mock('../../auth/platformAccess', () => ({ useCanWrite: () => true }));
vi.mock('../../services/api', () => ({
  useGetShopsQuery: () => ({
    data: h.shops ? { shops: h.shops } : undefined,
    isError: h.isError,
    isFetching: false,
    refetch: h.refetch,
  }),
  useUpdateUserLimitsMutation: () => [vi.fn(), { isLoading: false }],
}));

import { OwnerPanel } from './OwnerPanel';

const doc = { blocking: false, needsAcceptance: false, acceptedVersion: 1, acceptedAt: '2026-01-01', appliesFrom: null, overdueSince: null };
const overdueLegal = {
  hasOverdueItems: true,
  dpa: { ...doc, blocking: true, needsAcceptance: true, overdueSince: '2026-10-01' },
  privacyNotice: { ...doc, unavailable: false },
  platformTerms: { ...doc, currentVersion: 1 },
};

const owner = { userId: 'u1', email: 'o@x.com', name: 'Olive Owner', maxShops: null, effectiveLimit: 3, shopCount: 2 };
const shop = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  name: `Shop ${id}`,
  ownerId: 'u1',
  isPaused: false,
  ordersPaused: false,
  offlineBySuperadmin: false,
  ...over,
});

function renderPanel() {
  const router = createMemoryRouter(
    [
      { path: '/owners', element: <OwnerPanel owner={owner} globalDefault={3} onClose={vi.fn()} restoreFocusTo={null} /> },
      { path: '/shops', element: <div>SHOPS PAGE</div> },
    ],
    { initialEntries: ['/owners?owner=u1'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  h.shops = [];
  h.isError = false;
  h.refetch = vi.fn();
});
afterEach(cleanup);

describe('OwnerPanel: owned shops', () => {
  it('lists only this owner’s shops with a status chip, and opens a shop on click', () => {
    h.shops = [shop('a'), shop('b', { offlineBySuperadmin: true }), shop('x', { ownerId: 'u2' })];
    const router = renderPanel();
    expect(screen.getByText('Shop a')).toBeTruthy();
    expect(screen.getByText('Shop b')).toBeTruthy();
    expect(screen.queryByText('Shop x')).toBeNull();
    expect(screen.getByText('Online')).toBeTruthy();
    fireEvent.click(screen.getByText('Shop a'));
    expect(router.state.location.pathname + router.state.location.search).toBe('/shops?shop=a&section=details');
  });

  it('opens a shop with Enter on the row', () => {
    h.shops = [shop('a')];
    const router = renderPanel();
    fireEvent.keyDown(screen.getByText('Shop a').closest('li') as HTMLElement, { key: 'Enter' });
    expect(router.state.location.search).toBe('?shop=a&section=details');
  });

  it('renders the legal chip only for a shop with something to flag', () => {
    h.shops = [shop('a', { legalSummary: overdueLegal }), shop('b')];
    renderPanel();
    const flagged = screen.getByText('Shop a').closest('li') as HTMLElement;
    const clean = screen.getByText('Shop b').closest('li') as HTMLElement;
    expect(flagged.textContent).toMatch(/overdue/i);
    expect(clean.textContent).not.toMatch(/overdue/i);
  });

  it('shows the amber "Not accepted" pill (not Overdue) for an owner-paused shop with a not-accepted document', () => {
    const notAcceptedLegal = {
      hasOverdueItems: true,
      dpa: { ...doc, blocking: true, needsAcceptance: true, appliesFrom: '2099-01-01', overdueSince: null },
      privacyNotice: { ...doc, unavailable: false },
      platformTerms: { ...doc, currentVersion: 1 },
    };
    h.shops = [shop('a', { isPaused: true, offlineLegalOverdue: false, legalSummary: notAcceptedLegal })];
    renderPanel();
    const li = screen.getByText('Shop a').closest('li') as HTMLElement;
    const pill = li.querySelector('[data-testid="legal-badge"]') as HTMLElement;
    expect(pill.getAttribute('data-kind')).toBe('notAccepted');
    expect(pill.className).toContain('bg-amber-100');
    expect(li.textContent).toContain('Not accepted');
    expect(li.textContent).not.toMatch(/overdue/i);
  });

  it('shows 10 and expands with Show all', () => {
    h.shops = Array.from({ length: 12 }, (_, i) => shop(`s${i}`));
    renderPanel();
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Show all (12)' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(12);
    expect(screen.queryByRole('button', { name: /Show all/ })).toBeNull();
  });

  it('shows No shops. when the owner has none', () => {
    h.shops = [shop('x', { ownerId: 'u2' })];
    renderPanel();
    expect(screen.getByText('No shops.')).toBeTruthy();
  });

  it('shows a loading line while the list loads', () => {
    h.shops = undefined;
    renderPanel();
    expect(screen.getByText('Loading shops…')).toBeTruthy();
  });

  it('shows the error card and retries', () => {
    h.shops = undefined;
    h.isError = true;
    renderPanel();
    expect(screen.getByRole('alert').textContent).toContain('Failed to load shops');
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(h.refetch).toHaveBeenCalledTimes(1);
  });
});
