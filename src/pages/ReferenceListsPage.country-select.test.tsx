// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));
vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: () => {}, proceed: () => {} }),
}));
vi.mock('../services/api', () => ({
  useGetReferenceListsQuery: () => ({ currentData: undefined, isFetching: true, isError: false }),
  useUpdateReferenceListsMutation: () => [vi.fn(), { isLoading: false }],
  useGetShopByIdQuery: () => ({ data: undefined }),
}));

import { ReferenceListsPage } from './ReferenceListsPage';

describe('ReferenceListsPage country field', () => {
  afterEach(cleanup);

  it('is a drop-down (even with one country) listing "Germany (DE)", defaulting to Germany', () => {
    render(<ReferenceListsPage />);
    const field = screen.getByLabelText('Country') as HTMLSelectElement;
    expect(field.tagName).toBe('SELECT');
    expect(field.value).toBe('DE');
    expect(screen.getByRole('option', { name: 'Germany (DE)' })).toBeTruthy();
  });
});
