// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

type Q = { data?: unknown; isLoading?: boolean; isError?: boolean };
const ok = (data: unknown): Q => ({ data, isLoading: false, isError: false });

const state: Record<string, Q> = {};

vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../services/api', () => ({
  useGetShopsQuery: () => state.shops,
  useListContentReportsQuery: () => state.reports,
  useGetRejectionWatchQuery: () => state.watch,
  useGetDashboardAttentionQuery: () => state.attn,
  useExecuteListCoverImageLibraryForPlatformQuery: () => state.cover,
  useGetPlatformSupportEmailQuery: () => state.email,
  useGetPlatformLegalIdentityQuery: () => state.legal,
}));

import { DashboardPage } from './DashboardPage';

const legalOk = { platformName: 'P', operator: { legalName: 'L', address: 'A', email: 'e@x.com' } };
const attnEmpty = { nearOrderLimit: [], paymentFailed: [], cardPaymentsNotReady: [] };

beforeEach(() => {
  state.shops = ok({ shops: [] });
  state.reports = ok([]);
  state.watch = ok({ shops: [] });
  state.attn = ok(attnEmpty);
  state.cover = ok({ defaultImageId: 'img' });
  state.email = ok({ supportEmail: 'a@b.com' });
  state.legal = ok(legalOk);
});

function render() {
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  );
  return container;
}

describe('DashboardPage', () => {
  it('hides zero rows and shows the non-zero one', () => {
    state.reports = ok([{ status: 'received' }, { status: 'received' }]);
    const text = render().textContent ?? '';
    expect(text).toContain('content reports open');
    expect(text).not.toContain('Decline watch');
    expect(text).not.toContain('near order limit');
    expect(text).not.toContain('Nothing needs your attention');
  });

  it('shows the empty state when everything is zero', () => {
    expect(render().textContent).toContain('Nothing needs your attention');
  });

  it('counts only decline-watch shops with flags', () => {
    state.watch = ok({ shops: [{ rejections: { flags: [] } }, { rejections: { flags: ['x'] } }] });
    const c = render();
    expect(c.textContent).toContain('restaurant on Decline watch');
    expect(c.querySelector('li span')?.textContent).toBe('1');
  });

  // The count badge is its own <span>; the label <p> reads on from it ("1" + "content report open").
  const rowText = (c: HTMLElement) =>
    `${c.querySelector('li span')?.textContent} ${c.querySelector('li p')?.textContent}`;

  it('pluralizes the reports label for 1 vs 2+', () => {
    state.reports = ok([{ status: 'received' }]);
    expect(rowText(render())).toBe('1 content report open');
    state.reports = ok([{ status: 'received' }, { status: 'received' }]);
    expect(rowText(render())).toBe('2 content reports open');
  });

  it('pluralizes the decline-watch label for 1 vs 2+', () => {
    const flagged = { rejections: { flags: ['x'] } };
    state.watch = ok({ shops: [flagged] });
    expect(rowText(render())).toBe('1 restaurant on Decline watch');
    state.watch = ok({ shops: [flagged, flagged] });
    expect(rowText(render())).toBe('2 restaurants on Decline watch');
  });

  it('shows a skeleton, no false zero and no empty state while a source loads', () => {
    state.attn = { isLoading: true, isError: false };
    const c = render();
    expect(c.querySelector('[data-testid="attention-skeleton"]')).not.toBeNull();
    expect(c.textContent).not.toContain('Nothing needs your attention');
    expect(c.textContent).not.toContain('Could not load');
  });

  it('shows Could not load for a failed source and never the all-clear', () => {
    state.watch = { isLoading: false, isError: true };
    const text = render().textContent ?? '';
    expect(text).toContain('restaurants on Decline watch');
    expect(text).toContain('Could not load');
    expect(text).not.toContain('Nothing needs your attention');
  });

  it('renders subtext and links from the attention endpoint', () => {
    state.attn = ok({
      nearOrderLimit: [{ shopId: 'x1', name: 'Ma Pasta', acceptedOrderCount: 85, limit: 100, warningLevel: 80 }],
      paymentFailed: [{ shopId: 'p1', name: 'Luigi', daysLeft: 1, graceEndsAt: '', droppedForNonPayment: false }],
      cardPaymentsNotReady: [],
    });
    const c = render();
    expect(c.textContent).toContain('Ma Pasta - 85 of 100');
    expect(c.textContent).toContain('Luigi - 1 day left');
    expect(c.querySelector('a[href="/shops?shop=x1&section=usage"]')).not.toBeNull();
    expect(c.querySelector('a[href="/shops?shop=p1&section=subscription"]')).not.toBeNull();
  });

  it('omits Finish your setup when nothing is missing', () => {
    expect(render().textContent).not.toContain('Finish your setup');
  });

  it('shows only the applicable setup rows', () => {
    state.email = ok({ supportEmail: '  ' });
    const c = render();
    expect(c.textContent).toContain('Finish your setup');
    expect(c.textContent).toContain('Support email not set');
    expect(c.textContent).not.toContain('No default cover image');
    expect(c.textContent).not.toContain('Legal details incomplete');
  });

  it('does not render the setup card while a setup source loads', () => {
    state.legal = { isLoading: true };
    state.email = ok({ supportEmail: '' });
    expect(render().textContent).not.toContain('Finish your setup');
  });

  it('keeps DOM order: attention, restaurants, setup', () => {
    state.cover = ok({ defaultImageId: null });
    const c = render();
    const heads = [...c.querySelectorAll('h2')].map((h) => h.textContent);
    expect(heads).toEqual(['Needs your attention', 'Restaurants', 'Finish your setup']);
  });
});

describe('DashboardPage — content reports oldest age', () => {
  const rep = (status: string, daysAgo: number) => ({
    status,
    receivedAt: new Date(2026, 11, 1 - daysAgo, 10).toISOString(),
  });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 1, 12, 0, 0));
  });
  afterEach(() => vi.useRealTimers());

  it('shows the oldest age in red with an icon from 7 days', () => {
    state.reports = ok([rep('received', 16), rep('received', 2)]);
    const c = render();
    const row = c.querySelector('li')!;
    expect(row.textContent).toContain('content reports open');
    const sub = row.querySelector('p.text-xs span')!;
    expect(sub.textContent).toBe('oldest waiting 16 days');
    expect(sub.className).toContain('text-red-700');
    expect(sub.querySelector('svg')).not.toBeNull();
  });

  it('is plain (no red, no icon) under 7 days', () => {
    state.reports = ok([rep('received', 6)]);
    const sub = render().querySelector('li p.text-xs span')!;
    expect(sub.textContent).toBe('oldest waiting 6 days');
    expect(sub.className).not.toContain('text-red-700');
    expect(sub.querySelector('svg')).toBeNull();
  });

  it('has no subtext when there are no reports', () => {
    state.reports = ok([]);
    expect(render().textContent).not.toContain('oldest');
  });

  it('keeps Could not load on error and shows no age', () => {
    state.reports = { isLoading: false, isError: true };
    const text = render().textContent ?? '';
    expect(text).toContain('Could not load');
    expect(text).not.toContain('oldest');
  });
});

describe('DashboardPage — legal document rows', () => {
  const ldoc = { currentVersion: '1', acceptedVersion: '1', acceptedAt: '2026-01-01', needsAcceptance: false, appliesFrom: null, blocking: false, overdueSince: null };
  const summary = (dpa: Record<string, unknown>) => ({
    dpa: { ...ldoc, ...dpa },
    privacyNotice: { ...ldoc, unavailable: false },
    platformTerms: ldoc,
  });
  const overdue = summary({ needsAcceptance: true, blocking: true, appliesFrom: '2026-10-01', overdueSince: '2026-10-01' });
  const waiting = (from: string) => summary({ needsAcceptance: true, acceptedVersion: '0', appliesFrom: from });
  const s = (id: string, name: string, legalSummary: unknown, isDeleted = false) => ({ id, name, isDeleted, createdAt: '2020-01-01T00:00:00Z', legalSummary });
  const rowFor = (c: HTMLElement, text: string) => [...c.querySelectorAll('li')].find((li) => li.textContent?.includes(text));

  it('renders both rows with count, names and links, after the change-request row', () => {
    state.shops = ok({
      shops: [
        s('1', 'Alpha', overdue),
        s('2', 'Beta', waiting('2026-12-31')),
        s('3', 'Gamma', waiting('2026-12-15')),
        s('4', 'Ghost', overdue, true),
      ],
    });
    const c = render();
    const od = rowFor(c, 'documents overdue')!;
    expect(od.querySelector('span')?.textContent).toBe('1');
    expect(od.querySelector('p')?.textContent).toBe('restaurant has documents overdue');
    expect(od.textContent).toContain('Alpha');
    expect(od.textContent).not.toContain('Ghost');
    expect(od.querySelector('a')?.getAttribute('href')).toBe('/shops?legal=overdue');
    const ds = rowFor(c, 'must accept documents')!;
    expect(ds.querySelector('span')?.textContent).toBe('2');
    expect(ds.querySelector('p')?.textContent).toBe('restaurants must accept documents by 15 Dec 2026');
    expect(ds.textContent).toContain('Beta, Gamma');
    expect(ds.querySelector('a')?.getAttribute('href')).toBe('/shops?legal=open&status=running');
  });

  it('counts only running shops in the due-soon row and takes the earliest date from them', () => {
    state.shops = ok({
      shops: [
        s('1', 'RunLate', waiting('2026-12-31')),
        s('2', 'RunSoon', waiting('2026-12-15')),
        { ...s('3', 'PausedShop', waiting('2026-12-01')), isPaused: true },
        { ...s('4', 'OfflineShop', waiting('2026-12-02')), offlineBySuperadmin: true },
      ],
    });
    const ds = rowFor(render(), 'must accept documents')!;
    expect(ds.querySelector('span')?.textContent).toBe('2');
    expect(ds.querySelector('p')?.textContent).toBe('restaurants must accept documents by 15 Dec 2026');
    expect(ds.textContent).toContain('RunLate, RunSoon');
    expect(ds.textContent).not.toContain('PausedShop');
    expect(ds.textContent).not.toContain('OfflineShop');
  });

  it('does not count an owner-paused not-accepted shop as overdue and adds no "Not accepted" row', () => {
    const notAccepted = summary({ needsAcceptance: true, blocking: true, appliesFrom: '2099-01-01', overdueSince: null });
    state.shops = ok({ shops: [{ ...s('1', 'Paused', notAccepted), isPaused: true, offlineLegalOverdue: false }, s('2', 'Late', overdue)] });
    const c = render();
    const od = rowFor(c, 'documents overdue')!;
    expect(od.querySelector('span')?.textContent).toBe('1');
    expect(od.textContent).toContain('Late');
    expect(od.textContent).not.toContain('Paused');
    expect(c.textContent).not.toMatch(/not accepted/i);
    const labels = [...c.querySelectorAll('li p.text-sm')].map((p) => p.textContent);
    expect(labels).toEqual(['restaurant has documents overdue']);
  });

  it('uses the plural label and "+N more" truncation', () => {
    state.shops = ok({ shops: ['A', 'B', 'C'].map((n, i) => s(String(i), n, overdue)) });
    const row = rowFor(render(), 'documents overdue')!;
    expect(row.querySelector('p')?.textContent).toBe('restaurants have documents overdue');
    expect(row.textContent).toContain('A, B +1 more');
  });

  it('places the rows after change requests and before content reports', () => {
    state.shops = ok({ shops: [{ ...s('1', 'Alpha', overdue), pendingNameChange: 'x' }] });
    state.reports = ok([{ status: 'received' }]);
    const labels = [...render().querySelectorAll('li p.text-sm')].map((p) => p.textContent);
    expect(labels).toEqual(['change request waiting', 'restaurant has documents overdue', 'content report open']);
  });

  it('omits both rows when nothing is overdue or due, or only deleted shops are', () => {
    state.shops = ok({ shops: [s('1', 'Ghost', overdue, true), s('2', 'Ghost2', waiting('2026-12-31'), true), s('3', 'Fine', summary({}))] });
    const text = render().textContent ?? '';
    expect(text).not.toContain('documents overdue');
    expect(text).not.toContain('must accept documents');
  });

  it('gives every link a 32px minimum height', () => {
    state.shops = ok({ shops: [s('1', 'Alpha', overdue)] });
    state.cover = ok({ defaultImageId: null });
    const links = [...render().querySelectorAll('a')];
    expect(links.length).toBeGreaterThanOrEqual(3);
    for (const a of links) expect(a.className).toContain('min-h-8');
  });
});
