// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ canWrite: true, shops: [] as Record<string, unknown>[] }));

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => mocks.canWrite }));
vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../services/api', () => ({
  useGetShopsQuery: () => ({ data: { shops: mocks.shops }, isLoading: false, isError: false }),
  useRestoreShopMutation: () => [vi.fn(), { isLoading: false }],
  useSetMissedOrdersPauseLimitMutation: () => [vi.fn(), { isLoading: false }],
  useSetShopOfflineBySuperadminMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateShopMutation: () => [vi.fn(), { isLoading: false }],
  useGetShopByIdQuery: () => ({ data: undefined, isError: false }),
}));

import { ShopsPage } from './ShopsPage';

const base = {
  id: 'a1',
  name: 'Alpha Cafe',
  slug: 'alpha',
  currency: 'AUD',
  createdAt: '2025-01-01T00:00:00Z',
  isDeleted: false,
};

function openMenu(name = 'Alpha Cafe') {
  render(
    <MemoryRouter>
      <ShopsPage />
    </MemoryRouter>,
  );
  const trigger = screen.getAllByRole('button', { name: `Actions for ${name}` })[0];
  fireEvent.click(trigger);
  return { trigger, menu: screen.getByRole('menu') };
}

const flush = () =>
  act(() => {
    vi.runAllTimers();
  });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  mocks.canWrite = true;
  mocks.shops = [{ ...base }];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('shop row actions menu', () => {
  it('lists items in order with a separator before the offline action', () => {
    const { menu } = openMenu();
    const kids = Array.from(menu.children).map((c) => c.getAttribute('role'));
    expect(kids).toEqual(['menuitem', 'menuitem', 'menuitem', 'menuitem', 'menuitem', 'menuitem', 'separator', 'menuitem']);
    expect(Array.from(menu.children).map((c) => c.textContent)).toEqual([
      'Orders',
      'Subscription',
      'Usage',
      'Activity',
      'Address',
      'Auto-pause: after 3',
      '',
      'Take offline',
    ]);
  });

  it('links Orders to /shops/{id}/orders', () => {
    const { menu } = openMenu();
    expect(within(menu).getByRole('menuitem', { name: 'Orders for Alpha Cafe' }).getAttribute('href')).toBe(
      '/shops/a1/orders',
    );
  });

  it('deleted shop: Restore only', () => {
    mocks.shops = [{ ...base, isDeleted: true }];
    // deleted shops are hidden until "Show deleted" is ticked
    render(
      <MemoryRouter>
        <ShopsPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByLabelText('Show deleted'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Actions for Alpha Cafe' })[0]);
    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Restore Alpha Cafe' })).toBeTruthy();
    expect(menu.textContent).not.toMatch(/Address|Auto-pause|offline/i);
  });

  it('read-only active shop: Address clickable, Auto-pause info, no offline action', () => {
    mocks.canWrite = false;
    const { menu } = openMenu();
    expect(within(menu).getByRole('menuitem', { name: 'Address for Alpha Cafe' })).toBeTruthy();
    const info = within(menu).getByRole('menuitem', { name: 'Auto-pause: after 3 for Alpha Cafe' });
    expect(info.getAttribute('aria-disabled')).toBe('true');
    expect(info.tagName).not.toBe('BUTTON');
    expect(menu.textContent).not.toMatch(/offline|Restore/i);
    expect(menu.querySelector('[role="separator"]')).toBeNull();
  });

  it('read-only deleted shop: neither Restore nor shop actions', () => {
    mocks.canWrite = false;
    mocks.shops = [{ ...base, isDeleted: true }];
    render(
      <MemoryRouter>
        <ShopsPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByLabelText('Show deleted'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Actions for Alpha Cafe' })[0]);
    const menu = screen.getByRole('menu');
    expect(menu.textContent).not.toMatch(/Restore|Address|Auto-pause|offline/i);
  });

  it('owner-offline shop: "Block from going online" with matching dialog', () => {
    mocks.shops = [{ ...base, isPaused: true, offlineBySuperadmin: false }];
    const { menu } = openMenu();
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Block from going online for Alpha Cafe' }));
    flush();
    const dialog = screen.getByRole('dialog', { name: 'Block Alpha Cafe from going online?' });
    expect(within(dialog).getByRole('button', { name: 'Block from going online' })).toBeTruthy();
    expect(dialog.textContent).not.toMatch(/Force offline|Take offline/);
  });

  it('plain online shop: unchanged "Take offline" dialog', () => {
    const { menu } = openMenu();
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Take offline for Alpha Cafe' }));
    flush();
    const dialog = screen.getByRole('dialog', { name: 'Take Alpha Cafe offline?' });
    expect(within(dialog).getByRole('button', { name: 'Take offline' })).toBeTruthy();
  });

  it('Escape closes the menu and refocuses the trigger', () => {
    const { trigger } = openMenu();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('closes on outside click', () => {
    openMenu();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('focuses the first item on open and wraps with arrow keys', () => {
    const { menu } = openMenu();
    const items = within(menu).getAllByRole('menuitem').filter((i) => i.getAttribute('aria-disabled') !== 'true');
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(items[items.length - 1]);
    fireEvent.keyDown(items[items.length - 1], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[0]);
  });
});
