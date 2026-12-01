// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

const doc = { blocking: false, needsAcceptance: false, acceptedVersion: 1, acceptedAt: '2026-01-01', appliesFrom: null, overdueSince: null };
const base = { slug: 's', currency: 'AUD', createdAt: '2025-01-01T00:00:00Z', isDeleted: false, isPaused: false };
const shops = [
  {
    ...base, id: 'a1', name: 'Alpha Cafe',
    legalSummary: {
      hasOpenItems: true, hasOverdueItems: true,
      dpa: { ...doc, blocking: true, needsAcceptance: true, overdueSince: '2026-10-01' },
      privacyNotice: { ...doc, unavailable: false },
      platformTerms: { ...doc, currentVersion: 1 },
    },
  },
  { ...base, id: 'b2', name: 'Beta Diner' },
];

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));
vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../services/api', () => ({
  useGetShopsQuery: () => ({ data: { shops }, isLoading: false, isError: false }),
  useRestoreShopMutation: () => [vi.fn(), { isLoading: false }],
  useSetMissedOrdersPauseLimitMutation: () => [vi.fn(), { isLoading: false }],
  useSetShopOfflineBySuperadminMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateShopMutation: () => [vi.fn(), { isLoading: false }],
  useGetShopByIdQuery: () => ({ data: undefined, isError: false }),
}));

import { ShopsPage } from './ShopsPage';

function Probe() {
  const l = useLocation();
  return <div data-testid="loc">{l.pathname + l.search}</div>;
}

const renderAt = (url: string) => {
  const dom = render(
    <MemoryRouter initialEntries={[url]}>
      <ShopsPage />
      <Probe />
    </MemoryRouter>,
  ).container;
  return { dom, select: dom.querySelector('select') as HTMLSelectElement, loc: () => dom.querySelector('[data-testid="loc"]')!.textContent };
};
const rowNames = (dom: HTMLElement) => Array.from(dom.querySelectorAll('tbody tr')).map((r) => r.textContent ?? '');

afterEach(cleanup);

describe('ShopsPage legal filter from the URL', () => {
  it('/shops?legal=overdue pre-selects Overdue and filters the list', () => {
    const { dom, select } = renderAt('/shops?legal=overdue');
    expect(select.value).toBe('overdue');
    const rows = rowNames(dom);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain('Alpha Cafe');
  });

  it.each(['/shops', '/shops?legal=bogus', '/shops?legal=OVERDUE'])('%s behaves as "all"', (url) => {
    const { dom, select } = renderAt(url);
    expect(select.value).toBe('all');
    expect(rowNames(dom)).toHaveLength(2);
  });

  it('changing the select updates the URL and the list', () => {
    const { dom, select, loc } = renderAt('/shops');
    fireEvent.change(select, { target: { value: 'overdue' } });
    expect(loc()).toBe('/shops?legal=overdue');
    expect(select.value).toBe('overdue');
    expect(rowNames(dom)).toHaveLength(1);
    fireEvent.change(select, { target: { value: 'all' } });
    expect(loc()).toBe('/shops?legal=all');
    expect(rowNames(dom)).toHaveLength(2);
  });
});
