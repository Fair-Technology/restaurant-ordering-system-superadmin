// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ContentReport } from '../services/api';
import { formatReceivedAt } from './content-reports';

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));
let report: ContentReport = {
  id: 'r1',
  shopId: 's1',
  shopSlug: 'ma-pasta',
  shopName: 'Ma Pasta',
  category: 'fraud_or_scam',
  reason: 'x',
  status: 'actioned',
  receivedAt: '2026-11-01T10:00:00Z',
  decision: { decision: 'actioned', decidedBy: 'c189c8cf-78e7-4dde-8ea6-706b2af8a3c4', decidedByLabel: 'Alice Admin', decidedAt: '2026-11-02T10:00:00Z', reason: 'r' },
};
vi.mock('../services/api', () => ({
  useGetShopByIdQuery: () => ({ data: undefined }),
  useListContentReportsQuery: () => ({ data: [report], isLoading: false, isError: false, refetch: vi.fn() }),
  useGetShopsQuery: () => ({ data: { shops: [] }, isLoading: false, isError: false }),
  useDecideContentReportMutation: () => [vi.fn(), { isLoading: false }],
  useSetShopOfflineBySuperadminMutation: () => [vi.fn(), { isLoading: false }],
}));

import { ContentReportsPage } from './ContentReportsPage';

describe('ContentReportsPage mobile list', () => {
  afterEach(cleanup);
  it('shows shop, category, received, status and decision without hidden columns', () => {
    render(<MemoryRouter><ContentReportsPage /></MemoryRouter>);
    const item = within(screen.getByTestId('reports-mobile-list'));
    expect(item.getByText('Ma Pasta')).toBeTruthy();
    expect(item.getByText('ma-pasta')).toBeTruthy();
    expect(item.getByText('Fraud or scam')).toBeTruthy();
    expect(item.getByText(formatReceivedAt(report.receivedAt))).toBeTruthy();
    expect(item.getByText(/Alice Admin/)).toBeTruthy();
    expect(item.queryByText(/c189c8cf/)).toBeNull();
    expect(item.getByText(/Decision:/)).toBeTruthy();
  });

  it('shows "Deleted account" when the decider has no resolved label', () => {
    const original = report;
    report = { ...original, decision: { ...original.decision!, decidedByLabel: undefined, decidedByDeleted: true } };
    try {
      render(<MemoryRouter><ContentReportsPage /></MemoryRouter>);
      const item = within(screen.getByTestId('reports-mobile-list'));
      expect(item.getByText(/Deleted account/)).toBeTruthy();
      expect(item.queryByText(/c189c8cf/)).toBeNull();
    } finally {
      report = original;
    }
  });
});
