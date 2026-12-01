// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));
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
    data: {
      currentDpaVersion: 'v1',
      currentDpaIsDraft: false,
      subProcessors: [{ id: 'azure', name: 'Azure', purpose: { de: 'Hosting', en: 'Cloud hosting' }, location: { de: 'EU', en: 'West Europe' } }],
    },
  }),
  useUpdatePlatformLegalIdentityMutation: () => [vi.fn(), { isLoading: false }],
}));

import { MemoryRouter } from 'react-router-dom';
import { PlatformLegalPage } from './PlatformLegalPage';

describe('PlatformLegalPage mobile sub-processors', () => {
  afterEach(cleanup);
  it('shows name, purpose and location', () => {
    render(<MemoryRouter><PlatformLegalPage /></MemoryRouter>);
    fireEvent.click(screen.getByText('Data processing agreement (DPA)'));
    const list = within(screen.getByTestId('sub-processors-mobile-list'));
    expect(list.getByText('Azure')).toBeTruthy();
    expect(list.getByText('Cloud hosting')).toBeTruthy();
    expect(list.getByText('West Europe')).toBeTruthy();
  });
});
