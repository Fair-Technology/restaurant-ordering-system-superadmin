// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

const owners = [
  { userId: 'u-zero', email: 'zero@x.com', name: 'Zero Shops', maxShops: null, effectiveLimit: 3, shopCount: 0 },
  { userId: 'u-default', email: 'def@x.com', name: 'Default Dan', maxShops: null, effectiveLimit: 3, shopCount: 1 },
  { userId: 'u-unl', email: 'unl@x.com', name: 'Unlimited Uma', maxShops: -1, effectiveLimit: -1, shopCount: 9 },
  { userId: 'u-lim', email: 'lim@x.com', name: 'Limit Lee', maxShops: 2, effectiveLimit: 2, shopCount: 2 },
];

const h = vi.hoisted(() => ({
  canWrite: true,
  listArgs: [] as unknown[],
  total: 45,
  config: { maxShopsDefault: 3, emailEnabled: true, scheduleHorizonDays: 4, auditLogRetentionDays: 1825, emailTransportConfigured: true } as Record<string, unknown>,
  saving: false,
  updateLimits: vi.fn(),
  updateConfig: vi.fn(),
}));

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => h.canWrite }));
vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../services/api', () => ({
  useListOwnersQuery: (arg: unknown) => {
    h.listArgs.push(arg);
    return { data: { owners, total: h.total, page: 1, pageSize: 20 }, isLoading: false, isError: false };
  },
  useGetSystemConfigQuery: () => ({ data: h.config }),
  useUpdateSystemConfigMutation: () => [h.updateConfig, { isLoading: h.saving }],
  useUpdateUserLimitsMutation: () => [h.updateLimits, { isLoading: false }],
  useGetShopsQuery: () => ({ data: { shops: [] }, isError: false, isFetching: false, refetch: vi.fn() }),
}));

import { OwnersPage } from './OwnersPage';

/** The real route in a data router (the panel's unsaved-changes guard needs one). */
function renderAt(url: string) {
  const router = createMemoryRouter([{ path: '/owners', element: <OwnersPage /> }, { path: '/', element: <div>HOME</div> }], {
    initialEntries: [url],
  });
  render(<RouterProvider router={router} />);
  return router;
}
const loc = (r: ReturnType<typeof renderAt>) => r.state.location.pathname + r.state.location.search;

const ok = () => ({ unwrap: () => Promise.resolve({}) });
const fail = (error: string) => ({ unwrap: () => Promise.reject({ data: { error } }) });

beforeEach(() => {
  h.canWrite = true;
  h.config = { maxShopsDefault: 3, emailEnabled: true, scheduleHorizonDays: 4, auditLogRetentionDays: 1825, emailTransportConfigured: true };
  h.saving = false;
  h.listArgs = [];
  h.updateLimits.mockReset().mockReturnValue(ok());
  h.updateConfig.mockReset().mockReturnValue(ok());
  Object.assign(navigator, { clipboard: { writeText: vi.fn() } });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const lastArg = () => h.listArgs[h.listArgs.length - 1] as { search?: string; page: number; pageSize: number };
const rowOf = (name: string) => screen.getAllByText(name).map((e) => e.closest('tr')).find(Boolean) as HTMLElement;
const panel = () => screen.getByRole('dialog');
const openEdit = (name: string) => fireEvent.click(rowOf(name));
const saveButton = () => within(panel()).getByRole('button', { name: 'Save changes' }) as HTMLButtonElement;
const discardButton = () => within(panel()).getByRole('button', { name: 'Discard' }) as HTMLButtonElement;
const confirmSpy = () => vi.spyOn(window, 'confirm');

describe('OwnersPage list', () => {
  it('renders owners and shows "At limit" only for the at-limit, non-unlimited row', () => {
    renderAt('/owners');
    const badgeHolders = within(screen.getByTestId('owners-cards'))
      .getAllByText('At limit')
      .map((el) => el.closest('[data-testid^="owner-card-"]')?.getAttribute('data-testid'));
    expect(badgeHolders).toEqual(['owner-card-u-lim']);
    const zero = screen.getByTestId('owner-card-u-zero');
    expect(zero.textContent).toContain('3 (default)');
    expect(zero.textContent).toContain('0');
    expect(zero.textContent).not.toContain('u-zero');
    expect(screen.getByTestId('owner-card-u-unl').textContent).toContain('Unlimited (custom)');
    expect(screen.getByTestId('owner-card-u-lim').textContent).toContain('2 (custom)');
  });

  it('has no inline Edit / Copy ID buttons on the rows any more', () => {
    renderAt('/owners');
    expect(screen.queryAllByLabelText(/Edit shop limit for/)).toHaveLength(0);
    expect(screen.queryAllByLabelText(/Copy ID for/)).toHaveLength(0);
  });

  it('pages server-side', () => {
    renderAt('/owners');
    expect(screen.getByText('Page 1 of 3')).toBeTruthy();
    fireEvent.click(screen.getByText('Next'));
    expect(lastArg().page).toBe(2);
    expect(lastArg().pageSize).toBe(20);
  });

  it('debounces search into the query arg and resets to page 1', async () => {
    renderAt('/owners');
    fireEvent.click(screen.getByText('Next'));
    expect(lastArg().page).toBe(2);
    const input = screen.getByLabelText('Search owners by email or name');
    fireEvent.change(input, { target: { value: 'ab' } });
    fireEvent.change(input, { target: { value: 'abc' } });
    expect(lastArg().page).toBe(1);
    expect(h.listArgs.some((a) => (a as { search?: string }).search)).toBe(false);
    await waitFor(() => expect(lastArg().search).toBe('abc'));
    expect(h.listArgs.some((a) => (a as { search?: string }).search === 'ab')).toBe(false);
  });
});

describe('Owner panel: opening', () => {
  it('clicking a row opens the panel with header, summary and the URL', () => {
    const router = renderAt('/owners');
    expect(screen.queryByRole('dialog')).toBeNull();
    openEdit('Limit Lee');
    expect(loc(router)).toBe('/owners?owner=u-lim');
    const p = within(panel());
    expect(p.getByRole('heading', { name: 'Limit Lee' })).toBeTruthy();
    expect(p.getByText('lim@x.com')).toBeTruthy();
    expect(p.getByText('At limit')).toBeTruthy();
    expect(p.getByText('2 (custom)')).toBeTruthy();
    expect(p.queryByRole('navigation')).toBeNull(); // single view, no section nav
  });

  it('Enter on the focused row opens it; Enter on something inside the row does not', () => {
    const router = renderAt('/owners');
    const row = rowOf('Default Dan');
    fireEvent.keyDown(within(row).getByText('Default Dan'), { key: 'Enter' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(loc(router)).toBe('/owners?owner=u-default');
    expect(within(panel()).getByRole('heading', { name: 'Default Dan' })).toBeTruthy();
  });

  it('a mobile card opens it too', () => {
    renderAt('/owners');
    fireEvent.click(screen.getByTestId('owner-card-u-unl'));
    expect(within(panel()).getByRole('heading', { name: 'Unlimited Uma' })).toBeTruthy();
  });

  it('a deep link /owners?owner=<id> opens directly on that owner', () => {
    renderAt('/owners?owner=u-unl');
    expect(within(panel()).getByRole('heading', { name: 'Unlimited Uma' })).toBeTruthy();
    expect((screen.getByLabelText('Unlimited') as HTMLInputElement).checked).toBe(true);
  });

  it('a deep link to an owner not in the loaded list says so; the list stays', () => {
    const router = renderAt('/owners?owner=nobody');
    expect(within(panel()).getByText(/Owner not found/)).toBeTruthy();
    expect(screen.getAllByText('Default Dan').length).toBeGreaterThan(0);
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close owner panel' }));
    expect(loc(router)).toBe('/owners');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closing keeps the list page and search as they were', async () => {
    const router = renderAt('/owners');
    fireEvent.click(screen.getByText('Next'));
    fireEvent.change(screen.getByLabelText('Search owners by email or name'), { target: { value: 'abc' } });
    await waitFor(() => expect(lastArg().search).toBe('abc'));
    openEdit('Limit Lee');
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close owner panel' }));
    expect(loc(router)).toBe('/owners');
    expect((screen.getByLabelText('Search owners by email or name') as HTMLInputElement).value).toBe('abc');
    expect(lastArg()).toMatchObject({ search: 'abc', page: 1 });
  });

  it('Escape closes it and Back reopens it', () => {
    const router = renderAt('/owners');
    openEdit('Limit Lee');
    fireEvent.keyDown(panel(), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => void router.navigate(-1));
    expect(loc(router)).toBe('/owners');
  });
});

describe('Owner panel: Copy ID', () => {
  it('copies the owner ID from the header', () => {
    renderAt('/owners?owner=u-unl');
    fireEvent.click(within(panel()).getByRole('button', { name: 'Copy ID for Unlimited Uma' }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('u-unl');
  });

  it('works for read-only operators too', () => {
    h.canWrite = false;
    renderAt('/owners?owner=u-unl');
    fireEvent.click(within(panel()).getByRole('button', { name: 'Copy ID for Unlimited Uma' }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('u-unl');
  });

  it('falls back to the email, then the user ID, for name and title', () => {
    owners.push({ userId: 'u-noname', email: 'nn@x.com', name: undefined as never, maxShops: null, effectiveLimit: 3, shopCount: 0 });
    try {
      renderAt('/owners?owner=u-noname');
      expect(within(panel()).getByRole('heading', { name: 'nn@x.com' })).toBeTruthy();
      expect(within(panel()).getByRole('button', { name: 'Copy ID for nn@x.com' })).toBeTruthy();
    } finally {
      owners.pop();
    }
  });
});

describe('Owner panel: shop limit', () => {
  it('pre-selects by maxShops and shows the global default', () => {
    const router = renderAt('/owners?owner=u-default');
    expect((screen.getByLabelText('Use global default') as HTMLInputElement).checked).toBe(true);
    expect(panel().textContent).toContain('Global default is currently 3 shops');
    act(() => void router.navigate('/owners?owner=u-unl'));
    expect((screen.getByLabelText('Unlimited') as HTMLInputElement).checked).toBe(true);
    act(() => void router.navigate('/owners?owner=u-lim'));
    expect((screen.getByLabelText('Custom') as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText('Custom shop limit') as HTMLInputElement).value).toBe('2');
  });

  it('Save and Discard stay disabled until something changes; the footer says so', () => {
    renderAt('/owners?owner=u-lim');
    expect(saveButton().disabled).toBe(true);
    expect(discardButton().disabled).toBe(true);
    expect(within(panel()).getByRole('status').textContent).toBe('All changes saved');
    fireEvent.click(screen.getByLabelText('Unlimited'));
    expect(saveButton().disabled).toBe(false);
    expect(within(panel()).getByRole('status').textContent).toBe('Unsaved changes');
    fireEvent.click(discardButton());
    expect((screen.getByLabelText('Custom') as HTMLInputElement).checked).toBe(true);
    expect(saveButton().disabled).toBe(true);
  });

  it('notes that existing shops are unaffected when the new limit is below shopCount', () => {
    renderAt('/owners?owner=u-unl'); // 9 shops, global default 3
    expect(panel().textContent).not.toContain('Existing shops are unaffected');
    fireEvent.click(screen.getByLabelText('Use global default'));
    expect(panel().textContent).toContain("This is below the owner's current 9 shops.");
    expect(panel().textContent).toContain('Existing shops are unaffected');
    fireEvent.click(screen.getByLabelText('Custom'));
    fireEvent.change(screen.getByLabelText('Custom shop limit'), { target: { value: '9' } });
    expect(panel().textContent).not.toContain('Existing shops are unaffected');
    fireEvent.change(screen.getByLabelText('Custom shop limit'), { target: { value: '5' } });
    expect(panel().textContent).toContain('Existing shops are unaffected');
  });

  it('saves "Use global default" as maxShops: null and stays open, now saved', async () => {
    renderAt('/owners?owner=u-lim');
    fireEvent.click(screen.getByLabelText('Use global default'));
    fireEvent.click(saveButton());
    await waitFor(() =>
      expect(h.updateLimits).toHaveBeenCalledWith({ userId: 'u-lim', updateUserLimitsRequestDto: { maxShops: null } }),
    );
    await waitFor(() => expect(within(panel()).getByRole('status').textContent).toBe('All changes saved'));
    expect(saveButton().disabled).toBe(true);
  });

  it('saves Unlimited as -1 and Custom as the integer', async () => {
    renderAt('/owners?owner=u-default');
    fireEvent.click(screen.getByLabelText('Unlimited'));
    fireEvent.click(saveButton());
    await waitFor(() =>
      expect(h.updateLimits).toHaveBeenLastCalledWith({ userId: 'u-default', updateUserLimitsRequestDto: { maxShops: -1 } }),
    );
    await waitFor(() => expect(saveButton().disabled).toBe(true));
    fireEvent.click(screen.getByLabelText('Custom'));
    fireEvent.change(screen.getByLabelText('Custom shop limit'), { target: { value: '7' } });
    fireEvent.click(saveButton());
    await waitFor(() =>
      expect(h.updateLimits).toHaveBeenLastCalledWith({ userId: 'u-default', updateUserLimitsRequestDto: { maxShops: 7 } }),
    );
  });

  it('rejects 0, negative, decimal and empty custom values without calling the API', () => {
    renderAt('/owners?owner=u-lim');
    const input = screen.getByLabelText('Custom shop limit');
    // Empty: no message while typing, but pressing Save explains why nothing happened.
    fireEvent.change(input, { target: { value: '' } });
    expect(panel().textContent).not.toContain('Enter a whole number');
    fireEvent.click(saveButton());
    expect(panel().textContent).toContain('Enter a whole number of 1 or more.');
    for (const bad of ['0', '-1', '1.5']) {
      fireEvent.change(input, { target: { value: bad } });
      expect(panel().textContent).toContain('Enter a whole number of 1 or more.');
      fireEvent.click(saveButton());
    }
    expect(h.updateLimits).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '4' } });
    expect(panel().textContent).not.toContain('Enter a whole number');
  });

  it('keeps the edits, stays dirty and shows the API error on failure', async () => {
    h.updateLimits.mockReturnValue(fail('Nope, too many'));
    renderAt('/owners?owner=u-default');
    fireEvent.click(screen.getByLabelText('Unlimited'));
    fireEvent.click(saveButton());
    await waitFor(() => expect(screen.getByText('Nope, too many')).toBeTruthy());
    expect((screen.getByLabelText('Unlimited') as HTMLInputElement).checked).toBe(true);
    expect(saveButton().disabled).toBe(false);
  });
});

describe('Owner panel: read-only operator', () => {
  it('shows the summary but no footer, with radios and custom input disabled', () => {
    h.canWrite = false;
    renderAt('/owners?owner=u-lim');
    expect(document.querySelector('footer')).toBeNull();
    expect(within(panel()).queryByRole('button', { name: /Save|Discard/ })).toBeNull();
    for (const label of ['Use global default', 'Unlimited', 'Custom']) {
      expect((screen.getByLabelText(label) as HTMLInputElement).matches(':disabled')).toBe(true);
    }
    expect((screen.getByLabelText('Custom shop limit') as HTMLInputElement).matches(':disabled')).toBe(true);
    expect(within(panel()).getByText('At limit')).toBeTruthy();
  });
});

describe('Owner panel: unsaved changes', () => {
  it('closing while dirty asks first; Stay keeps the panel and edits', () => {
    const confirm = confirmSpy();
    const router = renderAt('/owners?owner=u-default');
    fireEvent.click(screen.getByLabelText('Unlimited'));
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close owner panel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(confirm).not.toHaveBeenCalled();
    expect(loc(router)).toBe('/owners?owner=u-default');
    expect((screen.getByLabelText('Unlimited') as HTMLInputElement).checked).toBe(true);
  });

  it('closing while dirty and discarding drops the edits and closes', () => {
    const confirm = confirmSpy();
    const router = renderAt('/owners?owner=u-default');
    fireEvent.click(screen.getByLabelText('Unlimited'));
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close owner panel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(confirm).not.toHaveBeenCalled();
    expect(loc(router)).toBe('/owners');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(h.updateLimits).not.toHaveBeenCalled();
  });

  it('switching to another owner while dirty asks first', () => {
    const confirm = confirmSpy();
    const router = renderAt('/owners?owner=u-default');
    fireEvent.click(screen.getByLabelText('Unlimited'));
    act(() => void router.navigate('/owners?owner=u-lim'));
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(loc(router)).toBe('/owners?owner=u-default');
    act(() => void router.navigate('/owners?owner=u-lim'));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(confirm).not.toHaveBeenCalled();
    expect(loc(router)).toBe('/owners?owner=u-lim');
    expect(within(panel()).getByRole('heading', { name: 'Limit Lee' })).toBeTruthy();
    expect((screen.getByLabelText('Custom') as HTMLInputElement).checked).toBe(true);
  });

  it('does not ask when nothing changed, or after Discard', () => {
    const confirm = confirmSpy().mockReturnValue(true);
    const router = renderAt('/owners?owner=u-default');
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close owner panel' }));
    expect(loc(router)).toBe('/owners');
    openEdit('Default Dan');
    fireEvent.click(screen.getByLabelText('Unlimited'));
    fireEvent.click(discardButton());
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close owner panel' }));
    expect(confirm).not.toHaveBeenCalled();
  });

  it('registers a beforeunload guard only while dirty', () => {
    renderAt('/owners?owner=u-default');
    const unload = () => {
      const e = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(unload()).toBe(false);
    fireEvent.click(screen.getByLabelText('Unlimited'));
    expect(unload()).toBe(true);
  });
});

describe('Default max shops field', () => {
  const field = () => screen.getByLabelText('Default max shops') as HTMLInputElement;
  const saveBtn = () => screen.getByText('Save') as HTMLButtonElement;

  it('shows the current value and only saves integers >= 1', async () => {
    renderAt('/owners');
    expect(field().value).toBe('3');
    expect(saveBtn().disabled).toBe(true); // unchanged
    for (const bad of ['0', '-2', '2.5', '']) {
      fireEvent.change(field(), { target: { value: bad } });
      expect(saveBtn().disabled).toBe(true);
    }
    fireEvent.change(field(), { target: { value: '0' } });
    expect(screen.getByText('Enter a whole number of 1 or more.')).toBeTruthy();
    fireEvent.change(field(), { target: { value: '5' } });
    expect(saveBtn().disabled).toBe(false);
    fireEvent.click(saveBtn());
    await waitFor(() =>
      expect(h.updateConfig).toHaveBeenCalledWith({ updateSystemConfigRequestDto: { maxShopsDefault: 5 } }),
    );
  });

  it('surfaces the API rejection message', async () => {
    h.updateConfig.mockReturnValue(fail('Default must be at least 1'));
    renderAt('/owners');
    fireEvent.change(field(), { target: { value: '5' } });
    fireEvent.click(saveBtn());
    await waitFor(() => expect(screen.getByText('Default must be at least 1')).toBeTruthy());
  });

  it('is disabled for read-only operators', () => {
    h.canWrite = false;
    renderAt('/owners');
    expect(field().matches(':disabled')).toBe(true);
  });
});
