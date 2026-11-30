// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));

const state = vi.hoisted(() => ({ eu: null as null | Record<string, unknown> }));
vi.mock('../services/api', () => ({
  useGetPlatformTermsAdminQuery: () => ({ data: undefined, isLoading: true, isError: false }),
  useSavePlatformTermsDraftMutation: () => [vi.fn(), { isLoading: false }],
  usePublishPlatformTermsMutation: () => [vi.fn(), { isLoading: false }],
  useGetShopByIdQuery: () => ({ data: undefined }),
  useGetPlatformLegalIdentityQuery: () => ({
    data: {
      platformName: 'Acme',
      salesSiteUrl: null,
      operator: { legalName: 'Acme GmbH', address: 'Street 1', email: 'a@example.com' },
      euRepresentative: state.eu,
      updatedAt: null,
      updatedBy: null,
    },
    isLoading: false,
    isError: false,
  }),
  useGetPlatformLegalQuery: () => ({
    data: { currentDpaVersion: '2026-11-30', currentDpaIsDraft: false, subProcessors: [] },
  }),
  useUpdatePlatformLegalIdentityMutation: () => [vi.fn(), { isLoading: false }],
}));

import { MemoryRouter } from 'react-router-dom';
import { PlatformLegalPage } from './PlatformLegalPage';

const HINT = /Shown on the platform's own sub-processors page/;

describe('PlatformLegalPage copy', () => {
  afterEach(cleanup);

  it('top paragraph is about the operator and go-live, not the EU representative', () => {
    render(<MemoryRouter><PlatformLegalPage /></MemoryRouter>);
    const top = screen.getByText(/appear in every restaurant's privacy notice/);
    expect(top.textContent).toMatch(/operator details/i);
    expect(top.textContent).toMatch(/no restaurant can go live/);
    expect(top.textContent).not.toMatch(/representative/i);
  });

  it('shows the EU representative hint when not appointed', () => {
    state.eu = null;
    render(<MemoryRouter><PlatformLegalPage /></MemoryRouter>);
    expect(screen.getByText(HINT)).toBeTruthy();
    expect((screen.getByLabelText('Appointed') as HTMLInputElement).checked).toBe(false);
  });

  it('shows the EU representative hint when appointed', () => {
    state.eu = { name: 'Rep GmbH', address: 'Rue 1', email: 'rep@example.com' };
    render(<MemoryRouter><PlatformLegalPage /></MemoryRouter>);
    expect((screen.getByLabelText('Appointed') as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText(HINT)).toBeTruthy();
  });
});
