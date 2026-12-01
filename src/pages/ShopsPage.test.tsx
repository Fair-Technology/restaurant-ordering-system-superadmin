// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const baseShops = [
  { id: 'a1', name: 'Alpha Cafe', slug: 'alpha', currency: 'AUD', createdAt: '2025-01-01T00:00:00Z', isDeleted: false },
  { id: 'b2', name: 'Beta Bistro', slug: 'beta', currency: 'NZD', createdAt: '2025-02-01T00:00:00Z', isDeleted: false },
];

const longReason = 'Takedown reason: ' + 'x'.repeat(480);
let shops: Record<string, unknown>[] = baseShops;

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

afterEach(() => {
  cleanup();
  shops = baseShops;
});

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

describe('ShopsPage tablet polish', () => {
  it('search icon sits above the input and ignores pointer events', () => {
    const dom = renderPage();
    const icon = dom.querySelector('#shops-search')?.parentElement?.querySelector('svg');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    expect(icon?.getAttribute('class')).toContain('pointer-events-none');
    expect(icon?.getAttribute('class')).toContain('z-10');
  });

  it('shows a visible "Legal" label next to the filter select', () => {
    renderPage();
    const label = screen.getByText('Legal', { selector: 'label > span' });
    expect(label.className).not.toContain('sr-only');
    expect(label.closest('label')?.querySelector('select')).not.toBeNull();
  });

  it('hides the Created column below lg and shows created date under the name until then', () => {
    const dom = renderPage();
    const th = Array.from(dom.querySelectorAll('thead th')).find((t) => t.textContent?.trim() === 'Created');
    expect(th?.className).toContain('hidden');
    expect(th?.className).toContain('lg:table-cell');
    const tds = dom.querySelector('tbody tr')!.querySelectorAll('td');
    const td = tds[tds.length - 1];
    expect(td.className).toContain('hidden');
    expect(td.className).toContain('lg:table-cell');
    const inline = dom.querySelector('tbody tr td span.sm\\:inline');
    expect(inline?.className).toContain('lg:hidden');
    expect(inline?.textContent).toMatch(/^Created /);
  });

  it('keeps the status pill on one line', () => {
    const dom = renderPage();
    const pill = Array.from(dom.querySelectorAll('tbody tr span')).find((e) => e.textContent === 'Online');
    expect(pill?.className).toContain('whitespace-nowrap');
  });

  it('clamps a long takedown reason to 2 lines with the full text in a tooltip', () => {
    shops = [{ ...baseShops[0], offlineBySuperadmin: true, offlineBySuperadminReason: longReason }];
    const dom = renderPage();
    const els = Array.from(dom.querySelectorAll(`[title="${longReason}"]`));
    expect(els).toHaveLength(2); // table row + mobile card
    for (const el of els) expect(el.className).toContain('line-clamp-2');
  });

  it.each([
    [1, 0, false, '1 shop total'],
    [2, 0, false, '2 shops total'],
    [1, 1, true, '1 shop (1 deleted)'],
    [1, 2, true, '1 shop (2 deleted)'],
    [2, 1, true, '2 shops (1 deleted)'],
  ])('subtitle for %i active, %i deleted (show deleted: %s)', (active, deleted, showDeleted, expected) => {
    shops = [
      ...Array.from({ length: active }, (_, i) => ({ ...baseShops[0], id: `act${i}`, name: `Act ${i}` })),
      ...Array.from({ length: deleted }, (_, i) => ({ ...baseShops[0], id: `del${i}`, name: `Del ${i}`, isDeleted: true })),
    ];
    renderPage();
    if (showDeleted) fireEvent.click(screen.getByLabelText('Show deleted'));
    expect(screen.getByText(expected)).toBeTruthy();
  });
});
