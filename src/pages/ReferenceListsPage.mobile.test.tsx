// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));
const lists = {
  countryCode: 'DE',
  allergens: [{ id: 'gluten', labels: { de: 'Gluten-DE', en: 'Gluten-EN' }, isActive: true }],
  additives: [],
  taxClasses: [{ id: 'std', labels: { de: 'Standard', en: 'Standard' }, isActive: true }],
  defaultTaxClassId: 'std',
  taxRates: [{ taxClassId: 'std', fulfilmentMode: 'delivery', rateBasisPoints: 700, effectiveFrom: '2026-01-01T00:00:00Z' }],
  updatedAt: null,
};
vi.mock('../services/api', () => ({
  useGetShopByIdQuery: () => ({ data: undefined }),
  useGetReferenceListsQuery: () => ({ currentData: lists, isFetching: false, isError: false }),
  useUpdateReferenceListsMutation: () => [vi.fn(), { isLoading: false }],
}));

import { ReferenceListsPage } from './ReferenceListsPage';

describe('ReferenceListsPage mobile lists', () => {
  afterEach(cleanup);
  it('gives each entry one full-width label input (language picker) and an Active checkbox', () => {
    render(<ReferenceListsPage />);
    const list = within(screen.getByTestId('Allergens-mobile-list'));
    expect(list.getByDisplayValue('Gluten-EN')).toBeTruthy();
    expect(list.queryByDisplayValue('Gluten-DE')).toBeNull();
    expect(list.getByRole('checkbox')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Label language'), { target: { value: 'de' } });
    const de = list.getByDisplayValue('Gluten-DE') as HTMLInputElement;
    expect(list.queryByDisplayValue('Gluten-EN')).toBeNull();
    fireEvent.change(de, { target: { value: 'Neu' } });
    expect(screen.getByText('Not saved yet')).toBeTruthy();
  });
  it('lists tax rates read-only on mobile', () => {
    render(<ReferenceListsPage />);
    const list = within(screen.getByTestId('tax-rates-mobile-list'));
    expect(list.getByText('Delivery')).toBeTruthy();
    expect(list.getByText(/Rate:/)).toBeTruthy();
  });
});
