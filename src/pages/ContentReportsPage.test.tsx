// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  canWrite: true,
  reports: [] as unknown[],
  shops: [] as unknown[],
  decide: vi.fn(),
  setOffline: vi.fn(),
}));

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => h.canWrite }));
vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../services/api', () => ({
  useListContentReportsQuery: () => ({ data: h.reports, isLoading: false, isError: false, refetch: vi.fn() }),
  useGetShopsQuery: () => ({ data: { shops: h.shops }, isLoading: false, isError: false }),
  useDecideContentReportMutation: () => [h.decide, { isLoading: false }],
  useSetShopOfflineBySuperadminMutation: () => [h.setOffline, { isLoading: false }],
}));

import { ContentReportsPage } from './ContentReportsPage';
import {
  ACTIONED_HINT,
  AUDIT_VISIBILITY_NOTE,
  DISMISSED_HINT,
  OFFLINE_POINTER_TEXT,
  REASON_PLACEHOLDER,
  REPORTS_SUBTITLE,
  REPORT_SCOPE_NOTE,
} from './content-reports';

const undecided = {
  id: 'r1',
  shopId: 's1',
  shopSlug: 'ma-pasta',
  shopName: 'Ma Pasta',
  category: 'fraud_or_scam',
  reason: 'They sell fake goods',
  status: 'received',
  receivedAt: '2026-11-01T10:00:00Z',
  reporterName: 'Rita Reporter',
  contentUrl: 'https://example.com/x',
};
const shopRow = { id: 's1', name: 'Ma Pasta', offlineBySuperadmin: false, offlineByOwner: false };
const ok = () => ({ unwrap: () => Promise.resolve({}) });

const renderPage = () => render(<MemoryRouter><ContentReportsPage /></MemoryRouter>);
// The table and the mobile list both render (CSS hides one), so take the first row.
const openRow = () => fireEvent.click(screen.getAllByLabelText('Open report from Ma Pasta')[0]);

beforeEach(() => {
  h.canWrite = true;
  h.reports = [undecided];
  h.shops = [shopRow];
  h.decide.mockReset().mockReturnValue(ok());
  h.setOffline.mockReset().mockReturnValue(ok());
});
afterEach(cleanup);

describe('ContentReportsPage — detail side panel', () => {
  it('opens a side panel (not a centered modal) with header and report content', () => {
    renderPage();
    expect(screen.queryByRole('dialog')).toBeNull();
    openRow();
    const dialog = screen.getByRole('dialog', { name: 'Content report' });
    expect(dialog).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Ma Pasta' })).toBeTruthy();
    expect(screen.getByText('They sell fake goods')).toBeTruthy();
    expect(screen.getByText('Rita Reporter')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'https://example.com/x' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Report sections' })).toBeNull();
  });

  it('has a header X and no bottom Close button', () => {
    renderPage();
    openRow();
    expect(screen.getByRole('button', { name: 'Close report panel' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('closes with the X button', () => {
    renderPage();
    openRow();
    fireEvent.click(screen.getByRole('button', { name: 'Close report panel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes on Escape', () => {
    renderPage();
    openRow();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens with Enter on a focused row and returns focus to it on close', () => {
    renderPage();
    const row = screen.getAllByLabelText('Open report from Ma Pasta')[0];
    row.focus();
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close report panel' }));
    expect(document.activeElement).toBe(row);
  });

  it('records a decision and shows the confirmation', async () => {
    renderPage();
    openRow();
    fireEvent.change(screen.getByLabelText(/Reason \(required\)/), { target: { value: 'Confirmed fraud' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    await waitFor(() =>
      expect(h.decide).toHaveBeenCalledWith({
        reportId: 'r1',
        decideContentReportBody: { decision: 'actioned', reason: 'Confirmed fraud' },
      }),
    );
    expect((await screen.findByRole('status')).textContent).toBe('Decision recorded.');
  });

  it('blocks an empty reason with an inline error', () => {
    renderPage();
    openRow();
    fireEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(h.decide).not.toHaveBeenCalled();
  });

  it('shows the visitor-only subtitle', () => {
    renderPage();
    expect(screen.getByText(REPORTS_SUBTITLE)).toBeTruthy();
    expect(screen.queryByText(/shop owners/)).toBeNull();
  });

  it('states once that a report covers the whole storefront', () => {
    renderPage();
    openRow();
    expect(screen.getAllByText(REPORT_SCOPE_NOTE)).toHaveLength(1);
  });

  it('shows the recorded decision for an already-decided report', () => {
    h.reports = [{ ...undecided, status: 'actioned', decision: { decision: 'actioned', decidedByLabel: 'Alice Admin', decidedAt: '2026-11-02T10:00:00Z', reason: 'Done' } }];
    renderPage();
    openRow();
    expect(screen.getByText('Recorded decision')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Record decision' })).toBeNull();
  });

  it('explains each decision option, the offline pointer, placeholder and audit line', () => {
    renderPage();
    openRow();
    expect(screen.getByText(ACTIONED_HINT)).toBeTruthy();
    expect(screen.getByText(DISMISSED_HINT)).toBeTruthy();
    expect(screen.getByText(AUDIT_VISIBILITY_NOTE)).toBeTruthy();
    expect(screen.getByPlaceholderText(REASON_PLACEHOLDER)).toBeTruthy();
    expect(screen.getByText(OFFLINE_POINTER_TEXT, { exact: false })).toBeTruthy();
    const link = screen.getByRole('button', { name: 'Go to Storefront' });
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll; // jsdom does not implement it
    expect(() => fireEvent.click(link)).not.toThrow();
    expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(h.decide).not.toHaveBeenCalled();
    expect((screen.getByLabelText('Actioned') as HTMLInputElement).checked).toBe(true);
  });

  it('hides the offline pointer when Dismissed is selected', () => {
    renderPage();
    openRow();
    fireEvent.click(screen.getByLabelText('Dismissed'));
    expect(screen.queryByText(OFFLINE_POINTER_TEXT, { exact: false })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Go to Storefront' })).toBeNull();
    expect(screen.getByText(DISMISSED_HINT)).toBeTruthy();
  });

  it('shows none of the new form copy for an already-decided report', () => {
    h.reports = [{ ...undecided, status: 'actioned', decision: { decision: 'actioned', decidedByLabel: 'Alice Admin', decidedAt: '2026-11-02T10:00:00Z', reason: 'Done' } }];
    renderPage();
    openRow();
    expect(screen.queryByText(ACTIONED_HINT)).toBeNull();
    expect(screen.queryByText(DISMISSED_HINT)).toBeNull();
    expect(screen.queryByText(AUDIT_VISIBILITY_NOTE)).toBeNull();
    expect(screen.queryByPlaceholderText(REASON_PLACEHOLDER)).toBeNull();
    expect(screen.queryByText(OFFLINE_POINTER_TEXT, { exact: false })).toBeNull();
  });

  it('still shows the hints and audit line to read-only operators', () => {
    h.canWrite = false;
    renderPage();
    openRow();
    expect(screen.getByText(ACTIONED_HINT)).toBeTruthy();
    expect(screen.getByText(DISMISSED_HINT)).toBeTruthy();
    expect(screen.getByText(AUDIT_VISIBILITY_NOTE)).toBeTruthy();
  });

  it('takes the storefront offline after confirming', async () => {
    renderPage();
    openRow();
    fireEvent.click(screen.getByRole('button', { name: 'Take storefront offline' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(h.setOffline).toHaveBeenCalled());
    expect(h.setOffline.mock.calls[0][0].shopId).toBe('s1');
    expect(h.setOffline.mock.calls[0][0].body.offline).toBe(true);
  });

  it('hides write controls for read-only operators', () => {
    h.canWrite = false;
    renderPage();
    openRow();
    expect(screen.queryByRole('button', { name: 'Record decision' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Take storefront offline' })).toBeNull();
  });
});

describe('ContentReportsPage — waiting age', () => {
  const at = (daysAgo: number) => new Date(2026, 11, 1 - daysAgo, 10).toISOString();
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 1, 12, 0, 0));
  });
  afterEach(() => vi.useRealTimers());

  it('0 days old reads "today" in list, table and panel', () => {
    h.reports = [{ ...undecided, receivedAt: at(0) }];
    renderPage();
    const inList = screen.getAllByText('today');
    expect(inList).toHaveLength(2); // mobile list + table
    for (const el of inList) {
      expect(el.className.includes('text-red-700')).toBe(false);
      expect(el.querySelector('svg')).toBeNull();
    }
    openRow();
    expect(screen.getByText('Waiting')).toBeTruthy();
    expect(screen.getAllByText('today')).toHaveLength(3);
  });

  it.each([
    [1, '1 day', false],
    [6, '6 days', false],
    [7, '7 days', true],
    [16, '16 days', true],
  ])('%i days old reads "Waiting: %s" without a doubled word (overdue: %s)', (days, bare, overdue) => {
    h.reports = [{ ...undecided, receivedAt: at(days) }];
    renderPage();
    // The table has no label, so it keeps the full "waiting N days" form.
    const full = screen.getByText(`waiting ${bare}`);
    // The mobile list row sits after a "Waiting:" label, so it reads bare.
    const inList = screen.getAllByText(bare);
    expect(inList).toHaveLength(1);
    for (const el of [full, ...inList]) {
      expect(el.className.includes('text-red-700')).toBe(overdue);
      expect(el.querySelector('svg') != null).toBe(overdue);
    }
    openRow();
    expect(screen.getByText('Waiting')).toBeTruthy();
    expect(screen.getAllByText(bare)).toHaveLength(2); // mobile list + panel
    expect(screen.getAllByText(`waiting ${bare}`)).toHaveLength(1);
    expect(screen.queryByText(/waiting waiting/i)).toBeNull();
  });

  it.each(['actioned', 'dismissed'])('shows no age for a %s report', (status) => {
    h.reports = [{ ...undecided, status, receivedAt: at(30), decision: undefined }];
    renderPage();
    expect(screen.queryByText(/waiting/)).toBeNull();
    expect(screen.queryByText(/Waiting/)).toBeNull();
    openRow();
    expect(screen.queryByText('Waiting')).toBeNull();
  });

  it.each([undefined, 'garbage'])('omits the age without crashing when receivedAt is %s', (bad) => {
    h.reports = [{ ...undecided, receivedAt: bad }];
    renderPage();
    expect(screen.queryByText(/waiting/)).toBeNull();
    expect(screen.queryByText(/Waiting/)).toBeNull();
    openRow();
    expect(screen.queryByText('Waiting')).toBeNull();
  });

  it('still shows the age to a read-only operator', () => {
    h.canWrite = false;
    h.reports = [{ ...undecided, receivedAt: at(16) }];
    renderPage();
    expect(screen.getByText('waiting 16 days')).toBeTruthy(); // table
    expect(screen.getAllByText('16 days')).toHaveLength(1); // mobile list
    openRow();
    expect(screen.getAllByText('16 days')).toHaveLength(2); // + panel
  });
});
