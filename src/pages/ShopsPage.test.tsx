// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { afterEach } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const shops = [
  { id: 'a1', name: 'Alpha Cafe', slug: 'alpha', currency: 'AUD', createdAt: '2025-01-01T00:00:00Z', isDeleted: false },
  { id: 'b2', name: 'Beta Bistro', slug: 'beta', currency: 'NZD', createdAt: '2025-02-01T00:00:00Z', isDeleted: false },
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

function renderPage() {
  return render(
    <MemoryRouter>
      <ShopsPage />
    </MemoryRouter>,
  ).container;
}

afterEach(cleanup);

// jsdom does no layout, so assert the Tailwind visibility classes rather than media queries.
describe('ShopsPage responsive layout', () => {
  it('gates the table to sm+ and the card list to below sm', () => {
    const dom = renderPage();
    const table = dom.querySelector('table');
    expect(table?.closest('.hidden.sm\\:block')).not.toBeNull();
    const list = dom.querySelector('[data-testid="shops-cards"]');
    expect(list?.className).toContain('sm:hidden');
  });

  it('renders one openable row per shop, with name and slug', () => {
    const dom = renderPage();
    const cards = dom.querySelectorAll('[data-testid^="shop-card-"]');
    expect(cards).toHaveLength(2);
    const [alpha, beta] = Array.from(cards) as HTMLElement[];
    expect(alpha.textContent).toContain('Alpha Cafe');
    expect(alpha.textContent).toContain('alpha');
    expect(beta.textContent).toContain('Beta Bistro');
    expect(alpha.getAttribute('tabindex')).toBe('0');
    for (const tr of Array.from(dom.querySelectorAll('tbody tr'))) expect(tr.getAttribute('tabindex')).toBe('0');
  });

  it('shows no Currency or Slug column; slug sits under the name', () => {
    const dom = renderPage();
    const headers = Array.from(dom.querySelectorAll('thead th')).map((t) => t.textContent?.trim());
    expect(headers).toEqual(['Shop', 'Status', 'Legal', 'Created']);
    const row = dom.querySelector('tbody tr') as HTMLElement;
    expect(row.textContent).toContain('alpha');
    expect(row.textContent).not.toContain('AUD');
    expect(Array.from(row.querySelectorAll('td')).some((td) => td.textContent === 'alpha')).toBe(false);
  });
});
