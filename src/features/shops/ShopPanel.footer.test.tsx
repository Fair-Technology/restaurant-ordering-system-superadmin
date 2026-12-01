// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { addShop, fail, mocks, resetMocks } from './shopPanelMocks';
import { loc, renderAt } from './shopPanelRender';

vi.mock('../../auth/platformAccess', async () => {
  const k = await import('./shopPanelMocks');
  return { useCanWrite: () => k.mocks.canWrite };
});
vi.mock('../../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../../services/api', async () => (await import('./shopPanelMocks')).apiMock());
vi.mock('./ShopSubscriptionSection', () => ({ ShopSubscriptionSection: () => <div>SUBSCRIPTION BODY</div> }));
vi.mock('./ShopUsageSection', () => ({ ShopUsageSection: () => <div>USAGE BODY</div> }));
vi.mock('./ShopActivitySection', () => ({ ShopActivitySection: () => <div>ACTIVITY BODY</div> }));

const URL = '/shops?shop=a1&section=details';
const footer = () => document.querySelector('footer') as HTMLElement;

beforeEach(resetMocks);
afterEach(cleanup);

describe('shop panel footer: offline action', () => {
  it('active shop: offline action left, save status + Discard + Save changes right', () => {
    addShop();
    renderAt(URL);
    const f = within(footer());
    expect(f.getByRole('button', { name: 'Take offline for Alpha Cafe' })).toBeTruthy();
    expect(f.getByRole('status').textContent).toBe('All changes saved');
    expect((f.getByRole('button', { name: 'Discard' }) as HTMLButtonElement).disabled).toBe(true);
    expect((f.getByRole('button', { name: 'Save changes' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('phone layout: all six section buttons render, nav wraps, footer shows full text', () => {
    addShop({ isPaused: true });
    renderAt(URL);
    const nav = screen.getByRole('navigation', { name: 'Shop sections' });
    for (const l of ['Details', 'Subscription', 'Usage', 'Activity', 'Orders', 'Legal']) {
      expect(within(nav).getByRole('button', { name: new RegExp(`^${l}`) })).toBeTruthy();
    }
    expect(nav.className).toContain('flex-wrap');
    expect(nav.className).not.toContain('overflow-x-auto');
    const f = within(footer());
    expect(f.getByRole('button', { name: /Block from going online/ }).textContent).toBe('Block from going online');
    expect(f.getByRole('status').textContent).toBe('All changes saved');
    expect(f.getByRole('status').querySelector('.sr-only')).toBeNull();
  });

  it('plain online shop: "Take offline" opens the unchanged confirm dialog and sends the request', async () => {
    addShop();
    renderAt(URL);
    fireEvent.click(within(footer()).getByRole('button', { name: 'Take offline for Alpha Cafe' }));
    const dialog = screen.getByRole('dialog', { name: 'Take Alpha Cafe offline?' });
    fireEvent.change(within(dialog).getByLabelText('Internal reason (optional)'), { target: { value: ' fraud ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Take offline' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Take Alpha Cafe offline?' })).toBeNull());
    expect(mocks.setOffline).toHaveBeenCalledWith({ shopId: 'a1', body: { offline: true, reason: 'fraud' } });
  });

  it('offline confirm button is red for Take offline and Block, accent for Bring back online', () => {
    const colour = (btn: string, footerBtn: string) => {
      fireEvent.click(screen.getByRole('button', { name: footerBtn }));
      const b = within(screen.getByRole('dialog', { name: /^(Take|Block|Bring) Alpha Cafe/ })).getByRole('button', { name: btn });
      return b.className;
    };
    addShop();
    renderAt(URL);
    expect(colour('Take offline', 'Take offline for Alpha Cafe')).toContain('bg-red-600 hover:bg-red-700');
    cleanup();
    resetMocks();
    addShop({ isPaused: true });
    renderAt(URL);
    expect(colour('Block from going online', 'Block from going online for Alpha Cafe')).toContain('bg-red-600');
    cleanup();
    resetMocks();
    addShop({ offlineBySuperadmin: true });
    renderAt(URL);
    const back = colour('Bring back online', 'Bring back online for Alpha Cafe');
    expect(back).toContain('bg-accent hover:bg-accent-strong');
    expect(back).not.toContain('bg-red-600');
  });

  it('owner-offline shop: "Block from going online" with matching dialog', () => {
    addShop({ isPaused: true });
    renderAt(URL);
    fireEvent.click(screen.getByRole('button', { name: 'Block from going online for Alpha Cafe' }));
    const dialog = screen.getByRole('dialog', { name: 'Block Alpha Cafe from going online?' });
    expect(within(dialog).getByRole('button', { name: 'Block from going online' })).toBeTruthy();
    expect(dialog.textContent).not.toMatch(/Force offline|Take offline/);
  });

  it('legal-overdue shop: pill, "Block from going online", and legal (not owner) dialog copy', () => {
    addShop({ isPaused: true, offlineLegalOverdue: true });
    renderAt(URL);
    expect(within(screen.getByRole('dialog')).getByText('Offline (documents overdue)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Block from going online for Alpha Cafe' }));
    const text = screen.getByRole('dialog', { name: 'Block Alpha Cafe from going online?' }).textContent;
    expect(text).toMatch(/legal documents are overdue/);
    expect(text).not.toMatch(/The owner has already switched/);
  });

  it('owner-paused without legal overdue: shows "Offline (owner)", not documents overdue', () => {
    addShop({ isPaused: true, offlineLegalOverdue: false });
    renderAt(URL);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Offline (owner)')).toBeTruthy();
    expect(dialog.textContent).not.toContain('Offline (documents overdue)');
  });

  it('owner-offline dialog does not carry the legal sentence', () => {
    addShop({ isPaused: true });
    renderAt(URL);
    fireEvent.click(screen.getByRole('button', { name: 'Block from going online for Alpha Cafe' }));
    const text = screen.getByRole('dialog', { name: 'Block Alpha Cafe from going online?' }).textContent;
    expect(text).toMatch(/The owner has already switched/);
    expect(text).not.toMatch(/legal documents/);
  });

  it('platform-offline and legal-overdue: "Bring back online" dialog mentions the documents', () => {
    addShop({ offlineBySuperadmin: true, offlineLegalOverdue: true });
    renderAt(URL);
    fireEvent.click(screen.getByRole('button', { name: 'Bring back online for Alpha Cafe' }));
    expect(screen.getByRole('dialog', { name: 'Bring Alpha Cafe back online?' }).textContent).toMatch(/Documents are also overdue/);
  });

  it('platform-offline shop: "Bring back online"', () => {
    addShop({ offlineBySuperadmin: true });
    renderAt(URL);
    fireEvent.click(screen.getByRole('button', { name: 'Bring back online for Alpha Cafe' }));
    expect(screen.getByRole('dialog', { name: 'Bring Alpha Cafe back online?' })).toBeTruthy();
  });

  it('a failed offline request keeps the dialog open with the same message as before', async () => {
    mocks.setOffline = vi.fn(() => fail());
    addShop();
    renderAt(URL);
    fireEvent.click(screen.getByRole('button', { name: 'Take offline for Alpha Cafe' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Take Alpha Cafe offline?' })).getByRole('button', { name: 'Take offline' }));
    expect(await screen.findByText('Could not take this shop offline. Please try again.')).toBeTruthy();
  });

  it('shows the platform status pill in the header', () => {
    addShop({ offlineBySuperadmin: true });
    renderAt(URL);
    expect(within(screen.getByRole('dialog')).getByText('Offline (platform)')).toBeTruthy();
  });
});

describe('shop panel: read-only operator', () => {
  it('shows everything but offers no Save, Discard, offline action or Restore', () => {
    mocks.canWrite = false;
    addShop();
    renderAt(URL);
    expect(document.querySelector('footer')).toBeNull();
    expect(screen.queryByRole('button', { name: /Save|Discard|offline|Restore/i })).toBeNull();
    for (const n of ['Street', 'Postcode', 'City', 'State / region', 'Country']) {
      expect((screen.getByLabelText(n) as HTMLInputElement).disabled).toBe(true);
    }
    expect((screen.getByLabelText('Missed orders before auto-pause') as HTMLSelectElement).disabled).toBe(true);
    // Still navigable
    expect(screen.getByRole('link', { name: 'View orders' }).getAttribute('href')).toBe('/shops?shop=a1&section=orders');
    fireEvent.click(screen.getByRole('button', { name: /^Usage/ }));
    expect(screen.getByText('USAGE BODY')).toBeTruthy();
  });

  it('read-only deleted shop: no Restore either', () => {
    mocks.canWrite = false;
    addShop({ isDeleted: true });
    renderAt(URL);
    expect(document.querySelector('footer')).toBeNull();
    expect(screen.queryByRole('button', { name: /Restore/ })).toBeNull();
  });
});

describe('shop panel: deleted shop', () => {
  it('is Restore-only: fields read-only, no Discard / Save / offline', () => {
    addShop({ isDeleted: true });
    renderAt(URL);
    const f = within(footer());
    expect(f.getByRole('button', { name: 'Restore Alpha Cafe' })).toBeTruthy();
    expect(f.queryByRole('button', { name: /Discard|Save changes|offline/i })).toBeNull();
    expect(f.queryByRole('status')).toBeNull();
    expect((screen.getByLabelText('Street') as HTMLInputElement).disabled).toBe(true);
    expect(within(screen.getByRole('dialog')).getByText('Deleted')).toBeTruthy();
    expect(within(screen.getByRole('dialog')).queryByText('Online')).toBeNull();
    // The other sections are still viewable
    fireEvent.click(screen.getByRole('button', { name: /^Activity/ }));
    expect(screen.getByText('ACTIVITY BODY')).toBeTruthy();
  });

  it('Restore confirms with the same dialog, restores, then closes the panel back to the list', async () => {
    addShop({ isDeleted: true });
    const { router } = renderAt(URL);
    fireEvent.click(screen.getByRole('button', { name: 'Restore Alpha Cafe' }));
    const dialog = screen.getByRole('dialog', { name: 'Restore Alpha Cafe?' });
    expect(dialog.textContent).toContain('Billing is not restarted. The owner must subscribe again.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore shop' }));
    await waitFor(() => expect(loc(router)).toBe('/shops'));
    expect(mocks.restore).toHaveBeenCalledWith({ shopId: 'a1' });
  });

  it('a failed Restore keeps the dialog and panel open', async () => {
    mocks.restore = vi.fn(() => fail());
    addShop({ isDeleted: true });
    const { router } = renderAt(URL);
    fireEvent.click(screen.getByRole('button', { name: 'Restore Alpha Cafe' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Restore Alpha Cafe?' })).getByRole('button', { name: 'Restore shop' }));
    expect(await screen.findByText('Could not restore this shop. Please try again.')).toBeTruthy();
    expect(loc(router)).toBe(URL);
  });
});
