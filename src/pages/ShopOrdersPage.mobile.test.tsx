// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { formatDate } from '../utils/date';
import { formatOrderTotal } from '../utils/money';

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
vi.mock('../services/api', () => ({
  useGetShopByIdQuery: () => ({ data: undefined }),
  useGetOrdersByShopQuery: () => ({ data: { orders: [order], total: 1, pageSize: 20 }, isLoading: false, isError: false }),
}));

import { ShopOrdersPage } from './ShopOrdersPage';

describe('ShopOrdersPage mobile list', () => {
  afterEach(cleanup);
  it('shows ref, status, customer, total and date', () => {
    render(
      <MemoryRouter initialEntries={['/shops/s1/orders']}>
        <Routes><Route path="/shops/:shopId/orders" element={<ShopOrdersPage />} /></Routes>
      </MemoryRouter>,
    );
    const list = within(screen.getByTestId('orders-mobile-list'));
    expect(list.getByText('ABC-123')).toBeTruthy();
    expect(list.getByText('Placed')).toBeTruthy();
    expect(list.getByText('Jane Doe')).toBeTruthy();
    expect(list.getByText(formatOrderTotal(order))).toBeTruthy();
    expect(list.getByText(formatDate(order.createdAt))).toBeTruthy();
  });
});
