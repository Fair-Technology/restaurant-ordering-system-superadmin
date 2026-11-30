// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ShopActivitySection } from './ShopActivitySection';

const h = vi.hoisted(() => ({ calls: [] as Array<Record<string, unknown>> }));

vi.mock('../../services/api', () => ({
  useGetShopByIdQuery: () => ({ data: { name: 'Ma Pasta' } }),
  useGetAuditEntriesQuery: (arg: Record<string, unknown>) => {
    h.calls.push(arg);
    return { isLoading: false, isError: false, data: { entries: [], total: 100, actorLabels: {} } };
  },
}));

function renderPage() {
  return render(
    <ShopActivitySection shopId="shop-1" />,
  );
}

const last = () => h.calls[h.calls.length - 1];

describe('ShopActivitySection area filter', () => {
  beforeEach(() => { h.calls.length = 0; });
  afterEach(cleanup);

  it('omits area when unfiltered', () => {
    renderPage();
    expect(last()).toEqual({ shopId: 'shop-1', page: 1, pageSize: 20 });
    expect(last()).not.toHaveProperty('area');
  });

  it('sends the selected area to the server', () => {
    renderPage();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'subscription' } });
    expect(last()).toEqual({ shopId: 'shop-1', page: 1, pageSize: 20, area: 'subscription' });
  });

  it('resets to page 1 when the area changes, and drops area when back to all', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(last()).toMatchObject({ page: 2 });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'menu' } });
    expect(last()).toMatchObject({ page: 1, area: 'menu' });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'all' } });
    expect(last()).not.toHaveProperty('area');
  });
});
