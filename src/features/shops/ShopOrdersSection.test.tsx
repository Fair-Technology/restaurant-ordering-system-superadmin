// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { formatDate } from '../../utils/date';
import { formatOrderTotal } from '../../utils/money';

const order = {
  id: 'o1',
  orderRef: 'ABC-123',
  displayState: 'PLACED',
  customerName: 'Jane Doe',
  subtotalCents: 1250,
  totalCents: 1250,
  currency: 'eur',
  createdAt: '2026-11-01T10:00:00Z',
};

vi.mock('../../services/api', () => ({ useGetOrdersByShopQuery: vi.fn() }));

import { useGetOrdersByShopQuery } from '../../services/api';
import { ShopOrdersSection } from './ShopOrdersSection';

const answer = (value: Record<string, unknown>) => vi.mocked(useGetOrdersByShopQuery).mockReturnValue(value as never);
const loaded = (orders: unknown[], total = orders.length, pageSize = 20) =>
  answer({ data: { orders, total, pageSize }, isLoading: false, isError: false });

beforeEach(() => loaded([order]));
afterEach(cleanup);

describe('ShopOrdersSection', () => {
  it('asks for the given shop, first page of 20', () => {
    render(<ShopOrdersSection shopId="s1" />);
    expect(useGetOrdersByShopQuery).toHaveBeenCalledWith({ shopId: 's1', page: 1, pageSize: 20 });
  });

  it('has no page heading or back link: the panel header names the shop', () => {
    render(<ShopOrdersSection shopId="s1" />);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('shows the "N orders total" line', () => {
    loaded([order], 41);
    render(<ShopOrdersSection shopId="s1" />);
    expect(screen.getByText('41 orders total')).toBeTruthy();
  });

  it('mobile list shows ref, status, customer, total and date', () => {
    render(<ShopOrdersSection shopId="s1" />);
    const list = within(screen.getByTestId('orders-mobile-list'));
    expect(list.getByText('ABC-123')).toBeTruthy();
    expect(list.getByText('Placed')).toBeTruthy();
    expect(list.getByText('Jane Doe')).toBeTruthy();
    expect(list.getByText(formatOrderTotal(order))).toBeTruthy();
    expect(list.getByText(formatDate(order.createdAt))).toBeTruthy();
  });

  it('desktop table shows the same order, with "Guest" for a nameless customer', () => {
    loaded([order, { ...order, id: 'o2', orderRef: 'XYZ-9', customerName: '  ', displayState: 'REJECTED' }]);
    render(<ShopOrdersSection shopId="s1" />);
    const table = within(screen.getByRole('table'));
    expect(table.getByText('ABC-123')).toBeTruthy();
    expect(table.getByText('Rejected').className).toContain('bg-[#fee2e2]');
    expect(table.getByText('Guest')).toBeTruthy();
  });

  it('pages with Prev / Next only when there is more than one page', () => {
    loaded([order], 45);
    render(<ShopOrdersSection shopId="s1" />);
    expect(screen.getByText('Page 1 of 3')).toBeTruthy();
    expect((screen.getByRole('button', { name: /Prev/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(useGetOrdersByShopQuery).toHaveBeenLastCalledWith({ shopId: 's1', page: 2, pageSize: 20 });
  });

  it('has no pager for a single page', () => {
    render(<ShopOrdersSection shopId="s1" />);
    expect(screen.queryByText(/^Page /)).toBeNull();
  });

  it('shows the empty state', () => {
    loaded([]);
    render(<ShopOrdersSection shopId="s1" />);
    expect(screen.getByText('No orders found for this shop.')).toBeTruthy();
  });

  it('shows the error state with a Try again button that refetches', () => {
    const refetch = vi.fn();
    answer({ data: undefined, isLoading: false, isError: true, isFetching: false, refetch });
    render(<ShopOrdersSection shopId="s1" />);
    expect(screen.getByText('Failed to load orders. Please try again.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('disables the button while the retry is in flight', () => {
    const refetch = vi.fn();
    answer({ data: undefined, isLoading: false, isError: true, isFetching: true, refetch });
    render(<ShopOrdersSection shopId="s1" />);
    const button = screen.getByRole('button', { name: /retrying/i }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(refetch).not.toHaveBeenCalled();
  });

  it('shows the loading screen on the first fetch', () => {
    answer({ data: undefined, isLoading: true, isError: false });
    render(<ShopOrdersSection shopId="s1" />);
    expect(screen.getByText('Loading orders')).toBeTruthy();
  });
});
