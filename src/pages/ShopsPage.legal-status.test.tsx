// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const doc = { blocking: false, needsAcceptance: false, acceptedVersion: 1, acceptedAt: '2026-01-01', appliesFrom: null, overdueSince: null };
const shops = [
  {
    id: 'a1', name: 'Alpha Cafe', slug: 'alpha', currency: 'AUD', createdAt: '2025-01-01T00:00:00Z', isDeleted: false,
    isPaused: true, offlineLegalOverdue: true, legalSummary: {
      hasOverdueItems: true,
      dpa: { ...doc, blocking: true, needsAcceptance: true, overdueSince: '2026-10-01' },
      privacyNotice: { ...doc, unavailable: false },
      platformTerms: { ...doc, currentVersion: 1 },
    },
  },
  {
    id: 'b2', name: 'Beta Diner', slug: 'beta', currency: 'AUD', createdAt: '2025-01-02T00:00:00Z', isDeleted: false,
    isPaused: true, offlineLegalOverdue: false,
  },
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

afterEach(cleanup);

describe('ShopsPage: paused shop with overdue legal documents', () => {
  it('shows "Offline (documents overdue)", not "Offline (owner)", in the table and the card', () => {
    const dom = render(<MemoryRouter><ShopsPage /></MemoryRouter>).container;
    const row = dom.querySelector('tbody tr') as HTMLElement;
    const card = dom.querySelector('[data-testid="shop-card-a1"]') as HTMLElement;
    for (const el of [row, card]) {
      expect(el.textContent).toContain('Offline (documents overdue)');
      expect(el.textContent).not.toContain('Offline (owner)');
    }
  });

  it('owner-paused shop without the legal flag shows "Offline (owner)" in the table and the card', () => {
    const dom = render(<MemoryRouter><ShopsPage /></MemoryRouter>).container;
    const row = dom.querySelectorAll('tbody tr')[1] as HTMLElement;
    const card = dom.querySelector('[data-testid="shop-card-b2"]') as HTMLElement;
    for (const el of [row, card]) {
      expect(el.textContent).toContain('Offline (owner)');
      expect(el.textContent).not.toContain('Offline (documents overdue)');
    }
  });

  it('keeps the "Offline (documents overdue)" pill on one line in the table', () => {
    const dom = render(<MemoryRouter><ShopsPage /></MemoryRouter>).container;
    const pill = Array.from(dom.querySelectorAll('tbody tr span')).find((e) => e.textContent === 'Offline (documents overdue)');
    expect(pill?.className).toContain('whitespace-nowrap');
  });
});
