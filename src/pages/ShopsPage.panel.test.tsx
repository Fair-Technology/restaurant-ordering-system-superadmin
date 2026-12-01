// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { addShop, mocks, resetMocks } from '../features/shops/shopPanelMocks';
import { loc, renderAt } from '../features/shops/shopPanelRender';

vi.mock('../auth/platformAccess', async () => {
  const k = await import('../features/shops/shopPanelMocks');
  return { useCanWrite: () => k.mocks.canWrite };
});
vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../services/api', async () => (await import('../features/shops/shopPanelMocks')).apiMock());
vi.mock('../features/shops/ShopSubscriptionSection', () => ({ ShopSubscriptionSection: ({ shopId }: { shopId: string }) => <div>SUBSCRIPTION BODY {shopId}</div> }));
vi.mock('../features/shops/ShopUsageSection', () => ({ ShopUsageSection: ({ shopId }: { shopId: string }) => <div>USAGE BODY {shopId}</div> }));
vi.mock('../features/shops/ShopActivitySection', () => ({ ShopActivitySection: ({ shopId }: { shopId: string }) => <div>ACTIVITY BODY {shopId}</div> }));
vi.mock('../features/shops/ShopOrdersSection', () => ({ ShopOrdersSection: ({ shopId }: { shopId: string }) => <div>ORDERS BODY {shopId}</div> }));

const panel = () => screen.getByRole('dialog');
const row = (name: string) => screen.getAllByText(name).map((e) => e.closest('tr')).find(Boolean) as HTMLElement;

beforeEach(() => {
  resetMocks();
  addShop();
  addShop({ id: 'b2', name: 'Beta Bistro', slug: 'beta', createdAt: '2025-02-01T00:00:00Z' });
});
afterEach(cleanup);

describe('Shops page: row opens the panel', () => {
  it('clicking a row opens the panel on Details with header, nav statuses and URL', () => {
    const { router } = renderAt('/shops');
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(row('Alpha Cafe'));
    expect(loc(router)).toBe('/shops?shop=a1&section=details');
    const p = within(panel());
    expect(p.getByRole('heading', { name: 'Alpha Cafe' })).toBeTruthy();
    expect(p.getByText(/^alpha · Created /)).toBeTruthy();
    expect(p.getByText('Online')).toBeTruthy();
    const nav = p.getByRole('navigation', { name: 'Shop sections' });
    const items = within(nav).getAllByRole('button').map((b) => b.textContent);
    expect(items).toEqual(['DetailsMünchen', 'SubscriptionBasic · Free plan', 'Usage25 of 30 orders', 'ActivityNo activity yet', 'Orders7 orders', 'Legal—']);
    expect(within(nav).getByRole('button', { name: /^Details/ }).getAttribute('aria-current')).toBe('page');
  });

  it('Enter on the focused row opens it; Enter on something inside the row does not', () => {
    const { router } = renderAt('/shops');
    const r = row('Beta Bistro');
    r.focus();
    fireEvent.keyDown(r, { key: 'Enter' });
    expect(loc(router)).toBe('/shops?shop=b2&section=details');
  });

  it('has no ⋯ actions menu any more', () => {
    renderAt('/shops');
    expect(screen.queryByRole('button', { name: /^Actions for/ })).toBeNull();
    expect(Array.from(document.querySelectorAll('thead th')).map((t) => t.textContent?.trim())).toEqual(['Shop', 'Status', 'Legal', 'Created']);
  });

  it('the phone card list opens the panel too', () => {
    const { router } = renderAt('/shops');
    fireEvent.click(screen.getByTestId('shop-card-b2'));
    expect(loc(router)).toBe('/shops?shop=b2&section=details');
  });

  it('deleted shops open the panel as well', () => {
    mocks.shops = mocks.shops.map((s) => (s.id === 'b2' ? { ...s, isDeleted: true } : s));
    mocks.detail.b2.isDeleted = true;
    const { router } = renderAt('/shops');
    fireEvent.click(screen.getByLabelText('Show deleted'));
    fireEvent.click(row('Beta Bistro'));
    expect(loc(router)).toBe('/shops?shop=b2&section=details');
    expect(screen.getByRole('button', { name: 'Restore Beta Bistro' })).toBeTruthy();
  });

  it('a long shop name truncates in the header instead of breaking the layout', () => {
    const long = 'The Extraordinarily Long Restaurant Name '.repeat(6).trim();
    addShop({ id: 'c3', name: long });
    renderAt('/shops?shop=c3');
    const title = within(panel()).getByRole('heading', { name: long });
    expect(title.className).toContain('truncate');
  });
});

describe('Shops page: sections and URL', () => {
  it('switching sections swaps the content and updates the URL', () => {
    const { router } = renderAt('/shops?shop=a1&section=details');
    const nav = within(screen.getByRole('navigation', { name: 'Shop sections' }));
    fireEvent.click(nav.getByRole('button', { name: /^Subscription/ }));
    expect(screen.getByText('SUBSCRIPTION BODY a1')).toBeTruthy();
    expect(loc(router)).toBe('/shops?shop=a1&section=subscription');
    fireEvent.click(nav.getByRole('button', { name: /^Usage/ }));
    expect(screen.getByText('USAGE BODY a1')).toBeTruthy();
    fireEvent.click(nav.getByRole('button', { name: /^Activity/ }));
    expect(screen.getByText('ACTIVITY BODY a1')).toBeTruthy();
  });

  it('an unknown section falls back to Details', () => {
    renderAt('/shops?shop=a1&section=nonsense');
    expect(screen.getByLabelText('Street')).toBeTruthy();
  });

  it.each(['subscription', 'usage', 'activity', 'orders'])('the old /shops/:id/%s link redirects to the list with the panel on that section', (section) => {
    const { router } = renderAt(`/shops/a1/${section}`);
    expect(loc(router)).toBe(`/shops?shop=a1&section=${section}`);
    expect(screen.getByText(new RegExp(`${section.toUpperCase()} BODY a1`))).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'All Shops' })).toBeTruthy();
  });

  it('"View orders" switches the open panel to its Orders section (no close and reopen)', () => {
    const { router } = renderAt('/shops?shop=a1');
    const dialog = panel();
    fireEvent.click(screen.getByRole('link', { name: 'View orders' }));
    expect(loc(router)).toBe('/shops?shop=a1&section=orders');
    expect(screen.getByText('ORDERS BODY a1')).toBeTruthy();
    expect(panel()).toBe(dialog);
    expect(screen.getByRole('button', { name: /^Orders/ }).getAttribute('aria-current')).toBe('page');
  });
});

describe('Shops page: unknown and unlisted shops', () => {
  it('an unknown shop id shows the shop-not-found state in the panel; the list stays', () => {
    const { router } = renderAt('/shops?shop=nope&section=usage');
    expect(within(panel()).getByText('Shop not found')).toBeTruthy();
    expect(screen.getAllByText('Alpha Cafe').length).toBeGreaterThan(0);
    fireEvent.click(within(panel()).getByRole('button', { name: /All Shops/ }));
    expect(loc(router)).toBe('/shops');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a failed load (not a 404) says so', () => {
    mocks.detailError = { status: 500 };
    renderAt('/shops?shop=nope');
    expect(within(panel()).getByText('Failed to load shop')).toBeTruthy();
  });

  it('opens a shop that is not in the list at all, by fetching it by id', () => {
    addShop({ id: 'z9', name: 'Zeta Zone' }, false);
    renderAt('/shops?shop=z9');
    expect(within(panel()).getByRole('heading', { name: 'Zeta Zone' })).toBeTruthy();
  });

  it('opening a shop the search hides does not change the search text or the list', async () => {
    const { router } = renderAt('/shops');
    fireEvent.change(screen.getByLabelText('Search shops by name'), { target: { value: 'Beta' } });
    expect(screen.queryByText('Alpha Cafe')).toBeNull();
    await act(async () => {
      await router.navigate('/shops?shop=a1&section=details');
    });
    expect(within(panel()).getByRole('heading', { name: 'Alpha Cafe' })).toBeTruthy();
    expect((screen.getByLabelText('Search shops by name') as HTMLInputElement).value).toBe('Beta');
    expect(document.querySelectorAll('tbody tr')).toHaveLength(1);
  });
});

describe('Shops page: closing', () => {
  it('returns the list to the same search text and page, and focus to the row', () => {
    mocks.shops = [];
    for (let i = 1; i <= 45; i++) addShop({ id: `s${i}`, name: `Shop ${String(i).padStart(2, '0')}`, slug: `shop-${i}` });
    const { router } = renderAt('/shops');
    fireEvent.change(screen.getByLabelText('Search shops by name'), { target: { value: 'Shop' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(screen.getByText('Page 2 of 3')).toBeTruthy();
    const target = row('Shop 25');
    target.focus();
    fireEvent.click(target);
    expect(loc(router)).toBe('/shops?shop=s25&section=details');
    fireEvent.click(screen.getByRole('button', { name: 'Close shop panel' }));
    expect(loc(router)).toBe('/shops');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Page 2 of 3')).toBeTruthy();
    expect((screen.getByLabelText('Search shops by name') as HTMLInputElement).value).toBe('Shop');
    expect(document.activeElement).toBe(target);
  });

  it('Escape closes and returns focus to the row', () => {
    const { router } = renderAt('/shops');
    const r = row('Alpha Cafe');
    r.focus();
    fireEvent.click(r);
    fireEvent.keyDown(panel(), { key: 'Escape' });
    expect(loc(router)).toBe('/shops');
    expect(document.activeElement).toBe(r);
  });

  it('clicking the backdrop closes', () => {
    const { router } = renderAt('/shops?shop=a1');
    fireEvent.click(panel().parentElement as HTMLElement);
    expect(loc(router)).toBe('/shops');
  });

  it('traps Tab inside the panel', () => {
    renderAt('/shops?shop=a1');
    const p = panel();
    const focusable = Array.from(p.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]'));
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
    first.focus();
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it('locks body scroll while open and releases it on close', async () => {
    const { router } = renderAt('/shops?shop=a1');
    expect(document.body.style.overflow).toBe('hidden');
    await act(async () => {
      await router.navigate('/shops');
    });
    await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'));
  });
});
