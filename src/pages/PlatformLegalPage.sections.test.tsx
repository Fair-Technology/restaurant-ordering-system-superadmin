// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));

const state = vi.hoisted(() => ({ identityError: false, dataError: false, termsError: false }));
const identity = {
  platformName: 'Acme',
  salesSiteUrl: null,
  operator: { legalName: 'Acme GmbH', address: 'Street 1', email: 'a@example.com' },
  euRepresentative: null,
  updatedAt: null,
  updatedBy: null,
};
const terms = { draft: { de: '', en: '' }, current: null, history: [] };
vi.mock('../services/api', () => ({
  useGetPlatformTermsAdminQuery: () =>
    state.termsError
      ? { data: undefined, isLoading: false, isError: true }
      : { data: terms, isLoading: false, isError: false },
  useGetShopByIdQuery: () => ({ data: undefined }),
  useSavePlatformTermsDraftMutation: () => [vi.fn(), { isLoading: false }],
  usePublishPlatformTermsMutation: () => [vi.fn(), { isLoading: false }],
  useGetPlatformLegalIdentityQuery: () =>
    state.identityError
      ? { data: undefined, isLoading: false, isError: true }
      : { data: identity, isLoading: false, isError: false },
  useGetPlatformLegalQuery: () =>
    state.dataError
      ? { data: undefined, isLoading: false, isError: true }
      : { data: { currentDpaVersion: 'v1', currentDpaIsDraft: false, subProcessors: [] }, isLoading: false, isError: false },
  useUpdatePlatformLegalIdentityMutation: () => [vi.fn(), { isLoading: false }],
}));

import { PlatformLegalPage } from './PlatformLegalPage';

const renderAt = (url = '/platform-legal') =>
  render(<MemoryRouter initialEntries={[url]}><PlatformLegalPage /></MemoryRouter>);

describe('PlatformLegalPage sections', () => {
  afterEach(() => {
    cleanup();
    state.identityError = state.dataError = state.termsError = false;
  });

  it('shows both groups and all three titles', () => {
    renderAt();
    const nav = screen.getByRole('navigation', { name: 'Legal sections' });
    for (const t of ['Your company', 'For restaurants', 'Operator details', 'Platform terms', 'Data processing agreement (DPA)']) {
      expect(nav.textContent).toContain(t);
    }
  });

  it('shows the operator details with no ?section=', () => {
    renderAt();
    expect(screen.getByLabelText('Platform name')).toBeTruthy();
    expect(screen.queryByTestId('platform-terms-section')).toBeNull();
    expect(screen.getByText('Operator details').getAttribute('aria-current')).toBe('page');
  });

  it('falls back to operator details for an unknown section', () => {
    renderAt('/platform-legal?section=bogus');
    expect(screen.getByLabelText('Platform name')).toBeTruthy();
  });

  it('switches what is rendered when another section is selected', () => {
    renderAt();
    fireEvent.click(screen.getByText('Platform terms'));
    expect(screen.getByTestId('platform-terms-section')).toBeTruthy();
    expect(screen.queryByLabelText('Platform name')).toBeNull();
    fireEvent.click(screen.getByText('Data processing agreement (DPA)'));
    expect(screen.getByText(/Current data processing agreement/)).toBeTruthy();
  });

  it('a failure in one section leaves the nav and the other sections working', () => {
    state.identityError = true;
    renderAt();
    expect(screen.getByText('Failed to load the platform legal details. Please try again.')).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Legal sections' })).toBeTruthy();
    fireEvent.click(screen.getByText('Platform terms'));
    expect(screen.getByTestId('platform-terms-section')).toBeTruthy();
    fireEvent.click(screen.getByText('Data processing agreement (DPA)'));
    expect(screen.getByText(/Current data processing agreement/)).toBeTruthy();

    state.identityError = false;
    state.dataError = true;
    cleanup();
    renderAt('/platform-legal?section=data');
    expect(screen.getByText('Failed to load the data processing details. Please try again.')).toBeTruthy();
    fireEvent.click(screen.getByText('Operator details'));
    expect(screen.getByLabelText('Platform name')).toBeTruthy();
  });

  it('warns before leaving a dirty section; Stay keeps the edit, Discard drops it and switches', () => {
    renderAt();
    fireEvent.change(screen.getByLabelText('Platform name'), { target: { value: 'Acme 2' } });
    fireEvent.click(screen.getByText('Data processing agreement (DPA)'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByText('Stay'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect((screen.getByLabelText('Platform name') as HTMLInputElement).value).toBe('Acme 2');

    fireEvent.click(screen.getByText('Data processing agreement (DPA)'));
    fireEvent.click(screen.getByText('Discard changes'));
    expect(screen.getByText(/Current data processing agreement/)).toBeTruthy();
    fireEvent.click(screen.getByText('Operator details'));
    expect((screen.getByLabelText('Platform name') as HTMLInputElement).value).toBe('Acme');
  });

  it('warns for a dirty terms draft and discards it', () => {
    renderAt('/platform-legal?section=terms');
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'en' } });
    fireEvent.change(screen.getByLabelText('English text (optional)'), { target: { value: 'hello' } });
    fireEvent.click(screen.getByText('Operator details'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByText('Discard changes'));
    fireEvent.click(screen.getByText('Platform terms'));
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'en' } });
    expect((screen.getByLabelText('English text (optional)') as HTMLInputElement).value).toBe('');
  });

  it('explains under the Platform terms heading that it is not the restaurant\'s own customer terms', () => {
    renderAt('/platform-legal?section=terms');
    const section = screen.getByTestId('platform-terms-section');
    expect(section.querySelector('h2')?.textContent).toBe('Platform terms');
    expect(
      screen.getByText('Between you and each restaurant. Not the terms a restaurant shows its own customers.'),
    ).toBeTruthy();
    expect(screen.getByText(/Nothing published yet/)).toBeTruthy();
  });

  it('shows the Data processing agreement (DPA) heading in its section', () => {
    renderAt('/platform-legal?section=data');
    expect(screen.getByRole('heading', { name: 'Data processing agreement (DPA)' })).toBeTruthy();
  });

  it('shows the operator-details intro only on the Operator details section', () => {
    const intro = /The operator details below appear/;
    const changed = /Not filled in yet\.|Last changed/;
    renderAt();
    expect(screen.getByText(intro)).toBeTruthy();
    expect(screen.getByText(changed)).toBeTruthy();
    for (const sec of ['terms', 'data']) {
      cleanup();
      renderAt(`/platform-legal?section=${sec}`);
      expect(screen.queryByText(intro)).toBeNull();
      expect(screen.queryByText(changed)).toBeNull();
    }
  });
});
