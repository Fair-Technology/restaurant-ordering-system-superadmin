// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));

const state = vi.hoisted(() => ({
  url: null as string | null,
  mutate: vi.fn(),
}));
vi.mock('../services/api', () => ({
  useGetPlatformTermsAdminQuery: () => ({ data: undefined, isLoading: true, isError: false }),
  useSavePlatformTermsDraftMutation: () => [vi.fn(), { isLoading: false }],
  usePublishPlatformTermsMutation: () => [vi.fn(), { isLoading: false }],
  useGetShopByIdQuery: () => ({ data: undefined }),
  useGetPlatformLegalIdentityQuery: () => ({
    data: {
      platformName: 'Acme',
      salesSiteUrl: state.url,
      operator: { legalName: 'Acme GmbH', address: 'Street 1', email: 'a@example.com' },
      euRepresentative: null,
      updatedAt: null,
      updatedBy: null,
    },
    isLoading: false,
    isError: false,
  }),
  useGetPlatformLegalQuery: () => ({
    data: { currentDpaVersion: '2026-11-30', currentDpaIsDraft: false, subProcessors: [] },
  }),
  useUpdatePlatformLegalIdentityMutation: () => [state.mutate, { isLoading: false }],
}));

import { MemoryRouter } from 'react-router-dom';
import { PlatformLegalPage } from './PlatformLegalPage';

const HINT = 'Enter a web address like www.example.com';
const field = () => screen.getByLabelText(/Sales site URL/) as HTMLInputElement;

describe('PlatformLegalPage sales site URL', () => {
  afterEach(() => {
    cleanup();
    state.url = null;
    state.mutate = vi.fn();
  });

  it('completes https:// on blur', () => {
    render(<MemoryRouter><PlatformLegalPage /></MemoryRouter>);
    fireEvent.change(field(), { target: { value: 'www.something.com' } });
    fireEvent.blur(field());
    expect(field().value).toBe('https://www.something.com');
    expect(screen.queryByText(HINT)).toBeNull();
  });

  it('shows a friendly error for an invalid address on blur', () => {
    render(<MemoryRouter><PlatformLegalPage /></MemoryRouter>);
    fireEvent.change(field(), { target: { value: 'not a url' } });
    fireEvent.blur(field());
    expect(screen.getByText(HINT)).toBeTruthy();
  });

  it('sends the completed address when Save is pressed without blurring', () => {
    state.mutate = vi.fn(() => ({ unwrap: () => Promise.resolve() }));
    render(<MemoryRouter><PlatformLegalPage /></MemoryRouter>);
    fireEvent.change(field(), { target: { value: 'www.something.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.mutate).toHaveBeenCalledTimes(1);
    expect(state.mutate.mock.calls[0][0].body.salesSiteUrl).toBe('https://www.something.com');
  });

  it('does not save an invalid address', () => {
    render(<MemoryRouter><PlatformLegalPage /></MemoryRouter>);
    fireEvent.change(field(), { target: { value: 'nodothere' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.mutate).not.toHaveBeenCalled();
    expect(screen.getByText(HINT)).toBeTruthy();
  });

  it('a loaded, untouched value is not dirty', () => {
    state.url = 'https://example.com';
    render(<MemoryRouter><PlatformLegalPage /></MemoryRouter>);
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.blur(field());
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
