// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { addShop, mocks, resetMocks } from './shopPanelMocks';
import { loc, renderAt } from './shopPanelRender';

vi.mock('../../auth/platformAccess', async () => {
  const k = await import('./shopPanelMocks');
  return { useCanWrite: () => k.mocks.canWrite };
});
vi.mock('../../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../../services/api', async () => (await import('./shopPanelMocks')).apiMock());
vi.mock('./ShopSubscriptionSection', () => ({ ShopSubscriptionSection: () => <div /> }));
vi.mock('./ShopUsageSection', () => ({ ShopUsageSection: () => <div /> }));
vi.mock('./ShopActivitySection', () => ({ ShopActivitySection: () => <div /> }));
vi.mock('./ShopOrdersSection', () => ({ ShopOrdersSection: () => <div /> }));

const doc = (over: Record<string, unknown> = {}) => ({
  currentVersion: '2', acceptedVersion: '2', acceptedAt: '2026-01-10T09:00:00Z',
  needsAcceptance: false, appliesFrom: null, blocking: false, overdueSince: null, ...over,
});
const legal = (over: Record<string, unknown> = {}) => {
  const s = { dpa: doc(), privacyNotice: { ...doc(), unavailable: false }, platformTerms: doc(), ...over } as Record<string, { needsAcceptance: boolean; blocking: boolean }>;
  const all = [s.dpa, s.privacyNotice, s.platformTerms];
  return { ...s, hasOpenItems: all.some((d) => d.needsAcceptance), hasOverdueItems: all.some((d) => d.blocking) };
};
const waiting = { needsAcceptance: true, appliesFrom: '2026-12-20', acceptedVersion: '1' };
const late = { needsAcceptance: true, blocking: true, appliesFrom: '2026-11-02', overdueSince: '2026-11-02', acceptedVersion: '1' };

const notAccepted = { needsAcceptance: true, blocking: true, appliesFrom: '2099-01-01', overdueSince: null, acceptedVersion: '1' };

const row = (name: string) => screen.getAllByText(name).map((e) => e.closest('tr')).find(Boolean) as HTMLElement;
const card = (id: string) => screen.getByTestId(`shop-card-${id}`);
const badgeOf = (el: HTMLElement) => within(el).queryByTestId('legal-badge');
const fullOf = (el: HTMLElement) => within(badgeOf(el)!).getByTestId('legal-badge-full').textContent;
const shortOf = (el: HTMLElement) => within(badgeOf(el)!).getByTestId('legal-badge-short').textContent;

beforeEach(() => {
  resetMocks();
});
afterEach(cleanup);

describe('Shops list legal badge', () => {
  beforeEach(() => {
    addShop({ id: 'ok', name: 'Fine Cafe', slug: 'fine', legalSummary: legal() });
    addShop({ id: 'wt', name: 'Waiting Cafe', slug: 'waiting', legalSummary: legal({ dpa: doc(waiting) }) });
    addShop({ id: 'od', name: 'Late Cafe', slug: 'late', legalSummary: legal({ dpa: doc(waiting), platformTerms: doc(late) }) });
  });

  it('shows nothing for a shop in order, amber for waiting, red for overdue, with dates', () => {
    renderAt('/shops');
    expect(badgeOf(row('Fine Cafe'))).toBeNull();
    const amber = badgeOf(row('Waiting Cafe'))!;
    expect(fullOf(row('Waiting Cafe'))).toBe('Due 20 Dec 2026');
    expect(amber.title).toBe('Due 20 Dec 2026');
    expect(amber.className).toContain('bg-[#fef3c7]');
    const red = badgeOf(row('Late Cafe'))!;
    expect(fullOf(row('Late Cafe'))).toBe('Overdue since 2 Nov 2026');
    expect(red.title).toBe('Overdue since 2 Nov 2026');
    expect(red.className).toContain('bg-[#fee2e2]');
  });

  it('shows a year-less short variant for the 640-1023px table, with the full text as tooltip', () => {
    renderAt('/shops');
    expect(shortOf(row('Late Cafe'))).toBe('Overdue 2 Nov');
    expect(shortOf(row('Waiting Cafe'))).toBe('Due 20 Dec');
  });

  it('shortens an overdue date far in the past', () => {
    addShop({ id: 'old', name: 'Old Cafe', slug: 'old', legalSummary: legal({ platformTerms: doc({ ...late, appliesFrom: '2026-01-15', overdueSince: '2026-01-15' }) }) });
    renderAt('/shops');
    expect(fullOf(row('Old Cafe'))).toBe('Overdue since 15 Jan 2026');
    expect(shortOf(row('Old Cafe'))).toBe('Overdue 15 Jan');
  });

  it('both spans carry the responsive classes', () => {
    renderAt('/shops');
    const badge = badgeOf(row('Late Cafe'))!;
    const full = within(badge).getByTestId('legal-badge-full').className;
    const short = within(badge).getByTestId('legal-badge-short').className;
    for (const c of ['inline', 'sm:hidden', 'lg:inline']) expect(full).toContain(c);
    for (const c of ['hidden', 'sm:inline', 'lg:hidden']) expect(short).toContain(c);
  });

  it('mobile cards show the same badge as the table rows', () => {
    renderAt('/shops');
    for (const [id, name] of [['ok', 'Fine Cafe'], ['wt', 'Waiting Cafe'], ['od', 'Late Cafe']]) {
      expect(badgeOf(card(id))?.textContent).toBe(badgeOf(row(name!))?.textContent);
    }
    expect(badgeOf(card('od'))).not.toBeNull();
  });

  it.each([
    ['owner-paused', { isPaused: true, offlineLegalOverdue: false }],
    ['platform takedown', { offlineBySuperadmin: true, offlineLegalOverdue: false }],
  ])('%s shop with a not-accepted document shows the amber "Not accepted" chip in row and card, not red Overdue', (_n, flags) => {
    addShop({ id: 'na', name: 'Paused Cafe', slug: 'paused', ...flags, legalSummary: legal({ dpa: doc(notAccepted) }) });
    renderAt('/shops');
    for (const el of [row('Paused Cafe'), card('na')]) {
      const b = badgeOf(el)!;
      expect(b.getAttribute('data-kind')).toBe('notAccepted');
      expect(b.className).toContain('bg-[#fef3c7]');
      expect(b.className).not.toContain('bg-[#fee2e2]');
      expect(fullOf(el)).toBe('Not accepted');
      expect(shortOf(el)).toBe('Not accepted');
      expect(el.textContent).not.toContain('Overdue since');
    }
    // phone card matches the table row
    expect(badgeOf(card('na'))?.textContent).toBe(badgeOf(row('Paused Cafe'))?.textContent);
  });

  it('a not-accepted shop is in "Open documents" but excluded from "Overdue only"', () => {
    addShop({ id: 'na', name: 'Paused Cafe', slug: 'paused', isPaused: true, offlineLegalOverdue: false, legalSummary: legal({ dpa: doc(notAccepted) }) });
    renderAt('/shops');
    const select = screen.getByLabelText('Legal documents') as HTMLSelectElement;
    const names = () => Array.from(document.querySelectorAll('tbody tr')).map((r) => r.querySelector('span.font-medium')?.textContent);
    fireEvent.change(select, { target: { value: 'open' } });
    expect(names()).toContain('Paused Cafe');
    fireEvent.change(select, { target: { value: 'overdue' } });
    expect(names()).not.toContain('Paused Cafe');
    expect(names()).toContain('Late Cafe');
  });

  it('the filter narrows the list and combines with search', () => {
    renderAt('/shops');
    const select = screen.getByLabelText('Legal documents') as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['All', 'Open documents', 'Overdue only']);
    const names = () => Array.from(document.querySelectorAll('tbody tr')).map((r) => r.querySelector('span.font-medium')?.textContent);
    expect(names()).toEqual(['Fine Cafe', 'Waiting Cafe', 'Late Cafe']);
    fireEvent.change(select, { target: { value: 'open' } });
    expect(names()).toEqual(['Waiting Cafe', 'Late Cafe']);
    fireEvent.change(select, { target: { value: 'overdue' } });
    expect(names()).toEqual(['Late Cafe']);
    fireEvent.change(screen.getByLabelText('Search shops by name'), { target: { value: 'waiting' } });
    expect(screen.getByText('No shops match your search.')).toBeTruthy();
  });
});

describe('Shop panel legal section', () => {
  const open = (summary: unknown) => {
    addShop({ legalSummary: summary });
    return renderAt('/shops?shop=a1&section=legal');
  };
  const docBlock = (k: string) => screen.getByTestId(`legal-doc-${k}`);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 12, 10, 0)); // 12 Nov 2026: 10 days after 2 Nov
  });
  afterEach(() => vi.useRealTimers());

  it('accepted: version and date, and the nav says Up to date', () => {
    open(legal());
    expect(docBlock('dpa').textContent).toContain('Accepted version 2 on 10 Jan 2026');
    expect(within(screen.getByRole('navigation', { name: 'Shop sections' })).getByRole('button', { name: /^Legal/ }).textContent).toBe('LegalUp to date');
  });

  it('waiting is amber, overdue is red with the date; nav counts them', () => {
    open(legal({ dpa: doc(waiting), platformTerms: doc(late) }));
    expect(docBlock('dpa').textContent).toContain('Waiting, due 20 Dec 2026');
    expect(within(docBlock('dpa')).getByText(/Waiting/).className).toContain('text-amber-700');
    expect(docBlock('platformTerms').textContent).toContain('Overdue since 2 Nov 2026 - 10 days');
    expect(within(docBlock('platformTerms')).getByText(/Overdue/).className).toContain('text-red-600');
    expect(screen.getByRole('button', { name: /^Legal/ }).textContent).toBe('Legal1 overdue');
  });

  it('not accepted on an owner-paused shop: amber "Must accept before switching on"; nav says "1 not accepted"', () => {
    addShop({ isPaused: true, offlineLegalOverdue: false, legalSummary: legal({ dpa: doc(notAccepted) }) });
    renderAt('/shops?shop=a1&section=legal');
    expect(docBlock('dpa').textContent).toContain('Must accept before switching on');
    expect(within(docBlock('dpa')).getByText(/Must accept/).className).toContain('text-amber-700');
    const nav = screen.getByRole('button', { name: /^Legal/ }).textContent;
    expect(nav).toBe('Legal1 not accepted');
    expect(nav).not.toContain('Up to date');
    expect(nav).not.toContain('overdue');
  });

  it('three documents, worst wins: overdue > waiting > not accepted in the nav', () => {
    open(legal({ dpa: doc(notAccepted), privacyNotice: { ...doc(waiting), unavailable: false }, platformTerms: doc(late) }));
    expect(screen.getByRole('button', { name: /^Legal/ }).textContent).toBe('Legal1 overdue');
    cleanup();
    resetMocks();
    open(legal({ dpa: doc(notAccepted), privacyNotice: { ...doc(waiting), unavailable: false } }));
    expect(screen.getByRole('button', { name: /^Legal/ }).textContent).toBe('Legal1 due');
  });

  it('nothing published, platform terms not published, privacy notice unavailable', () => {
    open(legal({
      dpa: doc({ currentVersion: null, acceptedVersion: null, acceptedAt: null }),
      privacyNotice: { ...doc({ acceptedVersion: null, acceptedAt: null, needsAcceptance: true }), unavailable: true },
      platformTerms: doc({ currentVersion: null, acceptedVersion: null, acceptedAt: null }),
    }));
    expect(docBlock('dpa').textContent).toContain('Nothing to accept yet');
    expect(docBlock('platformTerms').textContent).toContain('Not published yet');
    expect(docBlock('privacyNotice').textContent).toContain('Not available yet');
    expect(docBlock('privacyNotice').textContent).not.toContain('Not accepted');
    expect(screen.getByRole('button', { name: /^Legal/ }).textContent).toBe('LegalUp to date');
  });

  it('a read-only operator sees exactly the same content and no action buttons', () => {
    const summary = legal({ dpa: doc(waiting), platformTerms: doc(late) });
    open(summary);
    const writer = screen.getByRole('dialog').querySelector('[data-testid="legal-doc-dpa"]')!.parentElement!.textContent;
    cleanup();
    resetMocks();
    mocks.canWrite = false;
    open(summary);
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('[data-testid="legal-doc-dpa"]')!.parentElement!.textContent).toBe(writer);
    expect(within(screen.getByTestId('legal-doc-dpa').parentElement!).queryAllByRole('button')).toHaveLength(0);
  });

  it('waiting with a date warns the shop will be taken offline while it is online', () => {
    open(legal({ dpa: doc(waiting) }));
    expect(docBlock('dpa').textContent).toContain('Waiting, due 20 Dec 2026 The shop is taken offline on 20 Dec 2026 if not accepted.');
  });

  it.each([['platform takedown', { offlineBySuperadmin: true }], ['legal overdue', { offlineLegalOverdue: true }]])(
    'no offline warning while the shop is already offline (%s)',
    (_n, flags) => {
      addShop({ legalSummary: legal({ dpa: doc(waiting), platformTerms: doc(late) }), ...flags });
      renderAt('/shops?shop=a1&section=legal');
      expect(docBlock('dpa').textContent).toContain('Waiting, due 20 Dec 2026');
      expect(docBlock('dpa').textContent).not.toContain('taken offline on');
      expect(docBlock('platformTerms').textContent).toContain('Overdue since 2 Nov 2026 - 10 days');
    },
  );

  it('overdue with a single day uses the singular', () => {
    vi.setSystemTime(new Date(2026, 10, 3, 10, 0));
    open(legal({ platformTerms: doc(late) }));
    expect(docBlock('platformTerms').textContent).toContain('Overdue since 2 Nov 2026 - 1 day');
    expect(docBlock('platformTerms').textContent).not.toContain('1 days');
  });

  it('accepted rows show no acceptor', () => {
    open(legal());
    expect(docBlock('dpa').textContent).not.toMatch(/ by /i);
  });

  it('is reachable through the URL', () => {
    const { router } = open(legal());
    expect(loc(router)).toBe('/shops?shop=a1&section=legal');
  });
});
