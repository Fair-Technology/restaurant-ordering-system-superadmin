// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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

  it("scopes each shop's actions to its own row menu", () => {
    const dom = renderPage();
    const cards = dom.querySelectorAll('[data-testid^="shop-card-"]');
    expect(cards).toHaveLength(2);
    const [alpha, beta] = Array.from(cards) as HTMLElement[];
    expect(alpha.textContent).toContain('Alpha Cafe');
    expect(alpha.textContent).toContain('alpha');
    expect(beta.textContent).toContain('Beta Bistro');

    // The menu is portaled to <body>, so its items are NOT descendants of the card.
    // Scope per row by opening one menu at a time: the trigger lives in the card, and
    // only that shop's aria-labels may appear while it is open.
    const check = (card: HTMLElement, own: string, other: string) => {
      fireEvent.click(within(card).getByRole('button', { name: `Actions for ${own}` }));
      const menu = screen.getByRole('menu');
      expect(card.contains(menu)).toBe(false);
      for (const l of ['Orders', 'Subscription', 'Usage', 'Activity', 'Take offline']) {
        expect(menu.querySelector(`[aria-label="${l} for ${own}"]`)).not.toBeNull();
      }
      expect(menu.querySelector(`[aria-label*="${other}"]`)).toBeNull();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('menu')).toBeNull();
    };
    check(alpha, 'Alpha Cafe', 'Beta Bistro');
    check(beta, 'Beta Bistro', 'Alpha Cafe');
  });

  it('shows no Currency or Slug column; slug sits under the name', () => {
    const dom = renderPage();
    const headers = Array.from(dom.querySelectorAll('thead th')).map((t) => t.textContent?.trim());
    expect(headers).toEqual(['Shop', 'Status', 'Created', 'Actions']);
    const row = dom.querySelector('tbody tr') as HTMLElement;
    expect(row.textContent).toContain('alpha');
    expect(row.textContent).not.toContain('AUD');
    expect(Array.from(row.querySelectorAll('td')).some((td) => td.textContent === 'alpha')).toBe(false);
  });
});
