// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../services/api', () => ({
  useGetShopByIdQuery: vi.fn(),
  useGetOrdersByShopQuery: vi.fn(() => ({
    data: { orders: [], total: 0, pageSize: 20 },
    isLoading: false,
    isError: false,
  })),
}));

import { useGetShopByIdQuery } from '../services/api';
import { ShopOrdersPage } from './ShopOrdersPage';

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/shops/s1/orders']}>
      <Routes><Route path="/shops/:shopId/orders" element={<ShopOrdersPage />} /></Routes>
    </MemoryRouter>,
  );
}

describe('ShopOrdersPage heading', () => {
  afterEach(cleanup);

  it('includes the shop name when loaded', () => {
    vi.mocked(useGetShopByIdQuery).mockReturnValue({ data: { name: 'Golden Wok' } } as never);
    renderPage();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Orders — Golden Wok');
  });

  it('is just "Orders" when shop data is unavailable', () => {
    vi.mocked(useGetShopByIdQuery).mockReturnValue({ data: undefined } as never);
    renderPage();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Orders');
  });
});
