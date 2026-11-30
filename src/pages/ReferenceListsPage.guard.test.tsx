// @vitest-environment jsdom
// useBlocker needs a data router and jsdom cannot fire a real beforeunload/blocked navigation here, so the
// guard hook is stubbed; the dirty tracking, Save gating, confirm dialog and failed-save behaviour are real.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));

const update = vi.fn();
const lists = {
  countryCode: 'DE',
  allergens: [{ id: 'gluten', labels: { de: 'Gluten', en: 'Gluten' }, isActive: true }],
  additives: [],
  taxClasses: [{ id: 'std', labels: { de: 'Standard', en: 'Standard' }, isActive: true }],
  defaultTaxClassId: 'std',
  taxRates: [],
  updatedAt: null,
};
vi.mock('../services/api', () => ({
  useGetShopByIdQuery: () => ({ data: undefined }),
  useGetReferenceListsQuery: () => ({ currentData: lists, isFetching: false, isError: false }),
  useUpdateReferenceListsMutation: () => [update, { isLoading: false }],
}));

import { ReferenceListsPage } from './ReferenceListsPage';

const saveButton = () => screen.getByRole('button', { name: 'Save lists' }) as HTMLButtonElement;
// Allergens' "Active" checkbox is the first checkbox on the page.
const activeBox = () => screen.getAllByRole('checkbox')[0] as HTMLInputElement;

describe('ReferenceListsPage save guard', () => {
  afterEach(() => {
    cleanup();
    update.mockReset();
  });

  it('disables Save until something changes, and again when reverted', () => {
    render(<ReferenceListsPage />);
    expect(saveButton().disabled).toBe(true);
    fireEvent.click(activeBox());
    expect(saveButton().disabled).toBe(false);
    expect(screen.getByText('Not saved yet')).toBeTruthy();
    fireEvent.click(activeBox());
    expect(saveButton().disabled).toBe(true);
  });

  it('confirms with the change list, and keeps the draft when the save fails', async () => {
    update.mockReturnValue({ unwrap: () => Promise.reject({ data: { error: 'Nope' } }) });
    render(<ReferenceListsPage />);
    fireEvent.click(activeBox());
    fireEvent.click(saveButton());
    expect(screen.getByText('Save food & tax lists?')).toBeTruthy();
    expect(screen.getByText('Allergen "Gluten": Deactivated')).toBeTruthy();
    expect(screen.getByText('This changes food and tax data for every restaurant in DE.')).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(screen.getByText('Nope')).toBeTruthy());
    expect(activeBox().checked).toBe(false);
  });
});
