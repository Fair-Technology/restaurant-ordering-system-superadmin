// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

const base = { slug: 's', currency: 'AUD', createdAt: '2025-01-01T00:00:00Z', isDeleted: false, isPaused: false };
const shops = [
  { ...base, id: 'a1', name: 'Alpha Cafe' },
  { ...base, id: 'b2', name: 'Beta Paused', isPaused: true },
  { ...base, id: 'c3', name: 'Gamma Offline', offlineBySuperadmin: true },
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
  return {
    dom,
    legal: dom.querySelector('select[aria-label="Legal documents"]') as HTMLSelectElement,
    status: dom.querySelector('select[aria-label="Shop status"]') as HTMLSelectElement,
    loc: () => dom.querySelector('[data-testid="loc"]')!.textContent,
  };
};
const rowNames = (dom: HTMLElement) => Array.from(dom.querySelectorAll('tbody tr')).map((r) => r.textContent ?? '');

afterEach(cleanup);

describe('ShopsPage status filter from the URL', () => {
  it('?status=running hides paused and offline shops', () => {
    const { dom, status } = renderAt('/shops?status=running');
    expect(status.value).toBe('running');
    const rows = rowNames(dom);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain('Alpha Cafe');
  });

  it('shows all shops by default and offers All / Running only', () => {
    const { dom, status } = renderAt('/shops');
    expect(status.value).toBe('all');
    expect(Array.from(status.options).map((o) => [o.value, o.textContent])).toEqual([
      ['all', 'All'],
      ['running', 'Running only'],
    ]);
    expect(rowNames(dom)).toHaveLength(3);
  });

  it('choosing Running only / All updates the URL', () => {
    const { dom, status, loc } = renderAt('/shops?legal=open');
    fireEvent.change(status, { target: { value: 'running' } });
    expect(loc()).toBe('/shops?legal=open&status=running');
    expect(rowNames(dom)).toHaveLength(0);
    fireEvent.change(status, { target: { value: 'all' } });
    expect(loc()).toBe('/shops?legal=open');
  });

  it('changing Legal keeps status=running', () => {
    const { legal, loc } = renderAt('/shops?status=running');
    fireEvent.change(legal, { target: { value: 'overdue' } });
    expect(loc()).toBe('/shops?legal=overdue&status=running');
  });
});
