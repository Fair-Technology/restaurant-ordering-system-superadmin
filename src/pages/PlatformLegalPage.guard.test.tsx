// @vitest-environment jsdom
// useBlocker needs a data router and jsdom cannot fire a real beforeunload/blocked navigation here, so the
// guard hook is stubbed; the dirty tracking and Save gating are real. Legal has no confirm dialog.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));

const update = vi.fn();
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
  useGetPlatformLegalQuery: () => ({ data: undefined }),
  useUpdatePlatformLegalIdentityMutation: () => [update, { isLoading: false }],
}));

import { MemoryRouter } from 'react-router-dom';
import { PlatformLegalPage } from './PlatformLegalPage';

const saveButton = () => screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;
const nameInput = () => screen.getByLabelText('Platform name') as HTMLInputElement;

describe('PlatformLegalPage save guard', () => {
  afterEach(() => {
    cleanup();
    update.mockReset();
  });

  it('disables Save until something changes, and again when reverted', () => {
    render(<MemoryRouter><PlatformLegalPage /></MemoryRouter>);
    expect(saveButton().disabled).toBe(true);
    fireEvent.change(nameInput(), { target: { value: 'Acme 2' } });
    expect(saveButton().disabled).toBe(false);
    expect(screen.getByText('Not saved yet')).toBeTruthy();
    fireEvent.change(nameInput(), { target: { value: 'Acme' } });
    expect(saveButton().disabled).toBe(true);
  });

  it('saves straight away (no confirm dialog) and keeps the edits when the save fails', async () => {
    update.mockReturnValue({ unwrap: () => Promise.reject({ data: { error: 'Nope' } }) });
    render(<MemoryRouter><PlatformLegalPage /></MemoryRouter>);
    fireEvent.change(nameInput(), { target: { value: 'Acme 2' } });
    fireEvent.click(saveButton());
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(screen.getByText('Nope')).toBeTruthy());
    expect(nameInput().value).toBe('Acme 2');
  });
});
