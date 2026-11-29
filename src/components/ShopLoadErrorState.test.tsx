// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render as rtlRender, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ShopLoadErrorState } from './ShopLoadErrorState';

const render = (status?: number) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <ShopLoadErrorState status={status} resource="usage" />
    </MemoryRouter>,
  );

describe('ShopLoadErrorState', () => {
  it('shows not found for 404', () => {
    expect(render(404)).toContain('Shop not found');
  });
  it('shows not allowed for 403', () => {
    expect(render(403)).toContain('Not allowed');
  });
  it('shows a generic failure otherwise, with a way back', () => {
    const html = render(500);
    expect(html).toContain('Failed to load usage');
    expect(html).toContain('← All Shops');
    expect(render(undefined)).toContain('Failed to load usage');
  });

  afterEach(cleanup);

  it('"All Shops" back button navigates to the shops list, not the dashboard', () => {
    rtlRender(
      <MemoryRouter initialEntries={['/shops/x/usage']}>
        <Routes>
          <Route path="/shops/x/usage" element={<ShopLoadErrorState status={500} resource="usage" />} />
          <Route path="/shops" element={<div>SHOPS LIST</div>} />
          <Route path="/" element={<div>DASHBOARD</div>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /All Shops/ }));
    expect(screen.getByText('SHOPS LIST')).toBeTruthy();
    expect(screen.queryByText('DASHBOARD')).toBeNull();
  });
});
