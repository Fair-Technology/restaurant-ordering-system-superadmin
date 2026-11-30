// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));

const state = vi.hoisted(() => ({ isDraft: false }));
const identity = {
  platformName: 'Acme',
  salesSiteUrl: null,
  operator: { legalName: 'Acme GmbH', address: 'Street 1', email: 'a@example.com' },
  euRepresentative: null,
  updatedAt: null,
  updatedBy: null,
};
vi.mock('../services/api', () => ({
  useGetPlatformTermsAdminQuery: () => ({ data: undefined, isLoading: true, isError: false }),
  useSavePlatformTermsDraftMutation: () => [vi.fn(), { isLoading: false }],
  usePublishPlatformTermsMutation: () => [vi.fn(), { isLoading: false }],
  useGetShopByIdQuery: () => ({ data: undefined }),
  useGetPlatformLegalIdentityQuery: () => ({ data: identity, isLoading: false, isError: false }),
  useGetPlatformLegalQuery: () => ({
    data: { currentDpaVersion: '2026-11-30', currentDpaIsDraft: state.isDraft, subProcessors: [] },
  }),
  useUpdatePlatformLegalIdentityMutation: () => [vi.fn(), { isLoading: false }],
}));

import { MemoryRouter } from 'react-router-dom';
import { PlatformLegalPage } from './PlatformLegalPage';

const BADGE = 'DRAFT – not reviewed by a lawyer';

describe('PlatformLegalPage DPA draft badge', () => {
  afterEach(cleanup);
  it('shows the badge when currentDpaIsDraft is true', () => {
    state.isDraft = true;
    render(<MemoryRouter initialEntries={['/platform-legal?section=data']}><PlatformLegalPage /></MemoryRouter>);
    expect(screen.getByText(BADGE)).toBeTruthy();
  });
  it('hides the badge when currentDpaIsDraft is false', () => {
    state.isDraft = false;
    render(<MemoryRouter initialEntries={['/platform-legal?section=data']}><PlatformLegalPage /></MemoryRouter>);
    expect(screen.queryByText(BADGE)).toBeNull();
  });
});
