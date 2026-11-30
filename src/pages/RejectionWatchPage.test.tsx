// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const shop = (shopId: string, name: string, flags: string[]) => ({
  shopId,
  name,
  orderLimit: { acceptedOrderCount: 40, limit: 100, warningLevel: 80 },
  rejections: { rate: 0.5, rejectedByRestaurant: 9, flags, recentRejections: 0 },
});

let shops: ReturnType<typeof shop>[] = [];

vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => {} }));
vi.mock('../services/api', () => ({
  useGetRejectionWatchQuery: () => ({ isLoading: false, isError: false, data: { shops } }),
}));

import { RejectionWatchPage } from './RejectionWatchPage';

const renderPage = () => render(<MemoryRouter><RejectionWatchPage /></MemoryRouter>);

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
beforeEach(() => {
  shops = [shop('s1', 'Flagged Cafe', ['high_rate']), shop('s2', 'Quiet Diner', [])];
});
afterEach(cleanup);

describe('RejectionWatchPage', () => {
  it('shows only flagged shops by default', () => {
    renderPage();
    expect(screen.getAllByText('Flagged Cafe').length).toBeGreaterThan(0);
    expect(screen.queryByText('Quiet Diner')).toBeNull();
  });

  it("links each shop to its Usage section in the Shops side panel", () => {
    renderPage();
    const hrefs = screen.getAllByRole('link', { name: 'Flagged Cafe' }).map((a) => a.getAttribute('href'));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const h of hrefs) expect(h).toBe('/shops?shop=s1&section=usage');
  });

  it('reveals unflagged shops when "Show all" is toggled', () => {
    renderPage();
    fireEvent.click(screen.getByLabelText('Show all'));
    expect(screen.getAllByText('Quiet Diner').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Flagged Cafe').length).toBeGreaterThan(0);
  });

  it('shows the empty state when nothing is flagged', () => {
    shops = [shop('s2', 'Quiet Diner', [])];
    renderPage();
    expect(screen.getAllByText('No restaurant needs watching').length).toBeGreaterThan(0);
    expect(screen.queryByText('Quiet Diner')).toBeNull();
  });

  it('has exactly the plain column headers in the desktop table', () => {
    renderPage();
    const container = screen.getByTestId('scroll-container');
    const headers = within(container).getAllByRole('columnheader').map((h) => h.textContent);
    expect(headers).toEqual(['Restaurant', 'Orders this month', 'Declined', 'Why']);
  });

  it('renders the same filtered rows in the stacked mobile list', () => {
    renderPage();
    const cards = screen.getByTestId('rejection-watch-cards');
    expect(within(cards).getAllByRole('listitem')).toHaveLength(1);
    expect(within(cards).getByText('Flagged Cafe')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Show all'));
    expect(within(cards).getAllByRole('listitem')).toHaveLength(2);
  });
});
