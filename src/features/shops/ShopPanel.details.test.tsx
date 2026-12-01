// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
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
const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement;
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
const status = () => screen.getByRole('status').textContent;

let confirmSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetMocks();
  confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  confirmSpy.mockRestore();
});

function openDE() {
  addShop();
  return renderAt(URL);
}
function openFR() {
  addShop({ address: { street: '1 Rue X', postcode: '75001', city: 'Paris', country: 'France' } });
  mocks.detail.a1.countryCode = 'FR';
  return renderAt(URL);
}

describe('Details section: address (ported from the old Address dialog)', () => {
  it('opens pre-filled with the current address and auto-pause limit', () => {
    openDE();
    expect(field('Street').value).toBe('Hauptstr. 1');
    expect(field('Postcode').value).toBe('80331');
    expect(field('City').value).toBe('München');
    expect(field('State / region').value).toBe('Bayern');
    expect(field('Country').value).toBe('Germany');
    expect(field('Missed orders before auto-pause').value).toBe('3');
  });

  it('keeps country disabled', () => {
    openDE();
    expect(field('Country').disabled).toBe(true);
  });

  it('requires a state when the country has a list and blocks Save', async () => {
    openDE();
    fireEvent.change(field('State / region'), { target: { value: '' } });
    save();
    expect(await screen.findByText('State / region is required.')).toBeTruthy();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('blocks Save on empty street/postcode/city', () => {
    openDE();
    fireEvent.change(field('Street'), { target: { value: '   ' } });
    save();
    expect(screen.getByText('Street is required.')).toBeTruthy();
    fireEvent.change(field('Street'), { target: { value: 'x' } });
    fireEvent.change(field('Postcode'), { target: { value: '' } });
    save();
    expect(screen.getByText('Postcode is required.')).toBeTruthy();
    fireEvent.change(field('Postcode'), { target: { value: '1' } });
    fireEvent.change(field('City'), { target: { value: '' } });
    save();
    expect(screen.getByText('City is required.')).toBeTruthy();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('hides the state field for countries without a list', () => {
    openFR();
    expect(screen.queryByLabelText('State / region')).toBeNull();
    expect(field('Country').value).toBe('France');
  });

  it('saves valid data without country, trimmed, and the footer says all saved', async () => {
    openDE();
    fireEvent.change(field('Street'), { target: { value: '  Neue Str. 2 ' } });
    fireEvent.change(field('State / region'), { target: { value: 'Berlin' } });
    expect(status()).toBe('Unsaved changes');
    save();
    await waitFor(() => expect(status()).toBe('All changes saved'));
    expect(mocks.update).toHaveBeenCalledWith({
      shopId: 'a1',
      body: { address: { street: 'Neue Str. 2', postcode: '80331', city: 'München', state: 'Berlin' } },
    });
    expect('country' in mocks.update.mock.calls[0][0].body.address).toBe(false);
    expect(mocks.setLimit).not.toHaveBeenCalled();
    expect(field('Street').value).toBe('Neue Str. 2');
  });

  it('omits state for countries without a list', async () => {
    openFR();
    fireEvent.change(field('City'), { target: { value: 'Lyon' } });
    save();
    await waitFor(() => expect(mocks.update).toHaveBeenCalled());
    expect(mocks.update.mock.calls[0][0].body.address).toEqual({ street: '1 Rue X', postcode: '75001', city: 'Lyon' });
  });

  it('Discard restores the saved values', () => {
    openDE();
    fireEvent.change(field('City'), { target: { value: 'Köln' } });
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(field('City').value).toBe('München');
    expect(status()).toBe('All changes saved');
  });
});

describe('Details section: auto-pause limit and one Save for both', () => {
  it('saves only the limit when only the limit changed', async () => {
    openDE();
    fireEvent.change(field('Missed orders before auto-pause'), { target: { value: '5' } });
    save();
    await waitFor(() => expect(status()).toBe('All changes saved'));
    expect(mocks.setLimit).toHaveBeenCalledWith({ shopId: 'a1', body: { limit: 5 } });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('offers Off plus 1 to 10', () => {
    openDE();
    const labels = Array.from((field('Missed orders before auto-pause') as unknown as HTMLSelectElement).options).map((o) => o.textContent);
    expect(labels).toEqual(['Off', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });

  it('one Save makes both calls when both changed', async () => {
    openDE();
    fireEvent.change(field('City'), { target: { value: 'Köln' } });
    fireEvent.change(field('Missed orders before auto-pause'), { target: { value: '0' } });
    save();
    await waitFor(() => expect(status()).toBe('All changes saved'));
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.setLimit).toHaveBeenCalledWith({ shopId: 'a1', body: { limit: 0 } });
  });

  it('address saved, limit failed: says which one failed, keeps the saved one, keeps the typed limit', async () => {
    mocks.setLimit = vi.fn(() => fail({ error: 'Limit rejected.' }));
    openDE();
    fireEvent.change(field('City'), { target: { value: 'Köln' } });
    fireEvent.change(field('Missed orders before auto-pause'), { target: { value: '7' } });
    save();
    expect((await screen.findByRole('alert')).textContent).toBe('Address saved, but auto-pause was not: Limit rejected.');
    expect(field('City').value).toBe('Köln');
    expect(field('Missed orders before auto-pause').value).toBe('7');
    expect(status()).toBe('Unsaved changes');
    // Retrying sends only the part that failed
    mocks.setLimit = vi.fn(() => ({ unwrap: () => Promise.resolve({}) }));
    save();
    await waitFor(() => expect(status()).toBe('All changes saved'));
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.setLimit).toHaveBeenCalledTimes(1);
  });

  it('limit saved, address failed', async () => {
    mocks.update = vi.fn(() => fail({ error: 'Address is locked.' }));
    openDE();
    fireEvent.change(field('City'), { target: { value: 'Köln' } });
    fireEvent.change(field('Missed orders before auto-pause'), { target: { value: '7' } });
    save();
    expect((await screen.findByRole('alert')).textContent).toBe('Auto-pause saved, but the address was not: Address is locked.');
    expect(field('City').value).toBe('Köln');
  });

  it('a failed save keeps what the user typed (single failure shows the server message)', async () => {
    mocks.update = vi.fn(() => fail({ error: 'Address is locked.' }));
    openDE();
    fireEvent.change(field('Street'), { target: { value: 'Typed St 9' } });
    save();
    expect((await screen.findByRole('alert')).textContent).toBe('Address is locked.');
    expect(field('Street').value).toBe('Typed St 9');
    expect(status()).toBe('Unsaved changes');
  });

  it('falls back to a generic message without a server error', async () => {
    mocks.update = vi.fn(() => fail());
    openDE();
    fireEvent.change(field('Street'), { target: { value: 'Typed St 9' } });
    save();
    expect(await screen.findByText('Could not save the address. Please try again.')).toBeTruthy();
  });

  it('hides the limit when the shop is not in the list (limit unknown) and saves only the address', async () => {
    addShop({}, false);
    renderAt(URL);
    expect(screen.queryByLabelText('Missed orders before auto-pause')).toBeNull();
    fireEvent.change(field('City'), { target: { value: 'Köln' } });
    save();
    await waitFor(() => expect(mocks.update).toHaveBeenCalled());
    expect(mocks.setLimit).not.toHaveBeenCalled();
  });
});

describe('unsaved changes guard', () => {
  const dirty = () => fireEvent.change(field('City'), { target: { value: 'Köln' } });

  it('closing the panel warns; cancelling keeps the panel and typed values', async () => {
    const { router } = openDE();
    dirty();
    fireEvent.click(screen.getByRole('button', { name: 'Close shop panel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Stay' }));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(loc(router)).toBe(URL);
    expect(field('City').value).toBe('Köln');
  });

  it('closing the panel and confirming leaves without saving', async () => {
    const { router } = openDE();
    dirty();
    fireEvent.click(screen.getByRole('button', { name: 'Close shop panel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
    await waitFor(() => expect(loc(router)).toBe('/shops'));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('switching section warns; confirming switches and drops the edits', async () => {
    const { router } = openDE();
    dirty();
    fireEvent.click(screen.getByRole('button', { name: /^Usage/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
    await waitFor(() => expect(loc(router)).toBe('/shops?shop=a1&section=usage'));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(screen.getByText('USAGE BODY')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Details/ }));
    expect(field('City').value).toBe('München');
  });

  it('switching section and cancelling stays on Details', async () => {
    const { router } = openDE();
    dirty();
    fireEvent.click(screen.getByRole('button', { name: /^Usage/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Stay' }));
    expect(loc(router)).toBe(URL);
    expect(screen.queryByText('USAGE BODY')).toBeNull();
  });

  it('switching to a different shop warns', async () => {
    addShop({ id: 'b2', name: 'Beta Bistro', slug: 'beta' });
    const { router } = openDE();
    dirty();
    await act(async () => {
      await router.navigate('/shops?shop=b2&section=details');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(loc(router)).toBe(URL);
  });

  it('browser back warns', async () => {
    const { router } = renderAt('/shops');
    addShop();
    await act(async () => {
      await router.navigate(URL);
    });
    dirty();
    await act(async () => {
      await router.navigate(-1);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(loc(router)).toBe(URL);
  });

  it('beforeunload is prevented only while dirty', () => {
    openDE();
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    dirty();
    const edited = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(edited);
    expect(edited.defaultPrevented).toBe(true);
  });

  it('no warning when nothing changed, or after a successful save', async () => {
    const { router } = openDE();
    fireEvent.click(screen.getByRole('button', { name: /^Usage/ }));
    await waitFor(() => expect(loc(router)).toContain('usage'));
    fireEvent.click(screen.getByRole('button', { name: /^Details/ }));
    await waitFor(() => expect(loc(router)).toContain('details'));
    dirty();
    save();
    await waitFor(() => expect(status()).toBe('All changes saved'));
    fireEvent.click(screen.getByRole('button', { name: 'Close shop panel' }));
    await waitFor(() => expect(loc(router)).toBe('/shops'));
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});


describe('Details section: owner card', () => {
  const link = () => screen.getByRole('link', { name: 'Open owner' });

  it('shows the owner name and email, a Copy button and an Open owner link', () => {
    addShop({ ownerId: 'u-9' });
    mocks.detail.a1.ownerName = 'Olive Owner';
    mocks.detail.a1.ownerEmail = 'olive@x.com';
    renderAt(URL);
    expect(screen.getByText('Olive Owner')).toBeTruthy();
    expect(screen.getByText('olive@x.com')).toBeTruthy();
    expect(link().getAttribute('href')).toBe('/owners?owner=u-9');
    const writeText = vi.fn();
    Object.assign(navigator, { clipboard: { writeText } });
    fireEvent.click(screen.getByRole('button', { name: 'Copy owner email olive@x.com' }));
    expect(writeText).toHaveBeenCalledWith('olive@x.com');
  });

  it('shows No owner on record. when the shop has no owner', () => {
    addShop({ ownerId: null });
    renderAt(URL);
    expect(screen.getByText('No owner on record.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Open owner' })).toBeNull();
  });

  it('shows No owner on record. when the owner user was deleted (id set, name and email null)', () => {
    addShop({ ownerId: 'u-9' });
    mocks.detail.a1.ownerName = null;
    mocks.detail.a1.ownerEmail = null;
    renderAt(URL);
    expect(screen.getByText('No owner on record.')).toBeTruthy();
  });

  it('renders the same for a read-only operator', () => {
    mocks.canWrite = false;
    addShop({ ownerId: 'u-9' });
    mocks.detail.a1.ownerName = 'Olive Owner';
    mocks.detail.a1.ownerEmail = 'olive@x.com';
    renderAt(URL);
    expect(screen.getByText('Olive Owner')).toBeTruthy();
    expect(link()).toBeTruthy();
  });
});
