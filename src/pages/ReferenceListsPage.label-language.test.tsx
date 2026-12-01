// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));
const update = vi.fn();
const lists = {
  countryCode: 'DE',
  allergens: [{ id: 'gluten', labels: { de: 'Gluten-DE', en: 'Gluten-EN' }, isActive: true }],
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

describe('ReferenceListsPage label language picker', () => {
  afterEach(() => {
    cleanup();
    update.mockReset();
  });

  it('saves both languages when each is edited through the picker', () => {
    update.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    render(<ReferenceListsPage />);
    const list = within(screen.getByTestId('Allergens-mobile-list'));
    fireEvent.change(list.getByDisplayValue('Gluten-EN'), { target: { value: 'Gluten-EN2' } });
    fireEvent.change(screen.getByLabelText('Label language'), { target: { value: 'de' } });
    fireEvent.change(list.getByDisplayValue('Gluten-DE'), { target: { value: 'Gluten-DE2' } });
    fireEvent.click(screen.getByRole('button', { name: /^Save/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(update).toHaveBeenCalledTimes(1);
    const { body } = update.mock.calls[0][0];
    expect(body.allergens[0].labels).toEqual({ de: 'Gluten-DE2', en: 'Gluten-EN2' });
  });
});
