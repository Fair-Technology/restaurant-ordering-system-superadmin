// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../../services/api', () => ({ useGetAuditEntriesQuery: vi.fn() }));

import { useGetAuditEntriesQuery } from '../../services/api';
import { ShopActivitySection } from './ShopActivitySection';

const answer = (value: Record<string, unknown>) => vi.mocked(useGetAuditEntriesQuery).mockReturnValue(value as never);

afterEach(cleanup);

describe('ShopActivitySection error state', () => {
  it('shows the failure with a Try again button that refetches, leaving the filter in place', () => {
    const refetch = vi.fn();
    answer({ data: undefined, isLoading: false, isError: true, isFetching: false, refetch });
    render(<ShopActivitySection shopId="s1" />);
    expect(screen.getByText('Failed to load the activity log. Please try again.')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Activity area' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('disables the button while the retry is in flight', () => {
    const refetch = vi.fn();
    answer({ data: undefined, isLoading: false, isError: true, isFetching: true, refetch });
    render(<ShopActivitySection shopId="s1" />);
    const button = screen.getByRole('button', { name: /retrying/i }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(refetch).not.toHaveBeenCalled();
  });
});
