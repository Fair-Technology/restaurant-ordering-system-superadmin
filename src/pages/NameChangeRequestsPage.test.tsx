// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const h = vi.hoisted(() => ({
  canWrite: true,
  shops: [] as unknown[],
  approveName: vi.fn(),
  rejectName: vi.fn(),
  approveAddr: vi.fn(),
  rejectAddr: vi.fn(),
}));

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => h.canWrite }));
vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../services/api', () => ({
  useGetShopsQuery: () => ({ data: { shops: h.shops }, isLoading: false, isError: false }),
  useApproveShopNameChangeMutation: () => [h.approveName],
  useRejectShopNameChangeMutation: () => [h.rejectName],
  useApproveShopAddressChangeMutation: () => [h.approveAddr],
  useRejectShopAddressChangeMutation: () => [h.rejectAddr],
}));

import { NameChangeRequestsPage } from './NameChangeRequestsPage';

const ok = () => ({ unwrap: () => Promise.resolve({}) });

function shop(over: Record<string, unknown> = {}) {
  return {
    id: 's1',
    name: 'Shop One',
    address: { street: '1 Old St', city: 'Oldtown', postcode: '1111', country: 'AU' },
    pendingNameChange: null,
    pendingAddressChange: null,
    ...over,
  };
}

const nameChange = { requestedName: 'New Name', requestedSlug: 'new-name', requestedBy: 'abcdef123456', requestedByLabel: 'Nina Namer', requestedAt: '2026-01-01T00:00:00Z' };
const openRow = (kind: 'name' | 'address') => fireEvent.click(screen.getByLabelText(new RegExp(`^Open ${kind} change request`)));

const addressChange = {
  requestedAddress: { street: '2 New Rd', city: 'Newville', state: 'NSW', postcode: '2222', country: 'AU' },
  requestedBy: 'abcdef123456',
  requestedByLabel: 'Rita Requester',
  requestedAt: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  h.canWrite = true;
  h.shops = [];
  for (const f of [h.approveName, h.rejectName, h.approveAddr, h.rejectAddr]) f.mockReset().mockReturnValue(ok());
});
afterEach(cleanup);

describe('NameChangeRequestsPage — address changes', () => {
  it('renders current vs requested address (state omitted when absent)', () => {
    h.shops = [shop({ pendingAddressChange: addressChange })];
    render(<NameChangeRequestsPage />);
    expect(screen.getByText('1 Old St, 1111 Oldtown, AU')).toBeTruthy();
    expect(screen.getByText('2 New Rd, 2222 Newville, NSW, AU')).toBeTruthy();
    expect(screen.getByText('No name changes waiting.')).toBeTruthy();
  });

  it('shows the requester name, never the raw user id', () => {
    h.shops = [shop({ pendingAddressChange: addressChange })];
    const { container } = render(<NameChangeRequestsPage />);
    expect(screen.getByText('Rita Requester')).toBeTruthy();
    expect(container.textContent).not.toContain('abcdef12');
  });

  it('shows "Deleted account" when the requester has no label', () => {
    h.shops = [shop({
      pendingAddressChange: { ...addressChange, requestedByLabel: undefined, requestedByDeleted: true },
      pendingNameChange: { requestedName: 'New', requestedSlug: 'new', requestedBy: 'abcdef123456', requestedAt: '2026-01-01T00:00:00Z' },
    })];
    const { container } = render(<NameChangeRequestsPage />);
    expect(screen.getAllByText('Deleted account')).toHaveLength(2);
    expect(container.textContent).not.toContain('abcdef12');
    openRow('address');
    expect(within(screen.getByRole('dialog')).getByText('Deleted account')).toBeTruthy();
  });

  it('approve calls the approve mutation with the shopId', async () => {
    h.shops = [shop({ pendingAddressChange: addressChange })];
    render(<NameChangeRequestsPage />);
    openRow('address');
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(h.approveAddr).toHaveBeenCalledWith({ shopId: 's1' }));
    expect(h.approveName).not.toHaveBeenCalled();
  });

  it('reject calls the reject mutation with the shopId', async () => {
    h.shops = [shop({ pendingAddressChange: addressChange })];
    render(<NameChangeRequestsPage />);
    openRow('address');
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(h.rejectAddr).toHaveBeenCalledWith({ shopId: 's1' }));
    expect(h.rejectName).not.toHaveBeenCalled();
  });

  it('shows the compact one-liner for the Address section when only it is empty', () => {
    h.shops = [shop({ pendingNameChange: { requestedName: 'New', requestedSlug: 'new', requestedBy: 'abcdef123456', requestedAt: '2026-01-01T00:00:00Z' } })];
    render(<NameChangeRequestsPage />);
    expect(screen.getByText('No address changes waiting.')).toBeTruthy();
    expect(screen.queryByText('No name changes waiting.')).toBeNull();
    expect(screen.queryByText('No requests waiting.')).toBeNull();
  });

  it('shows a single combined line when both sections are empty', () => {
    h.shops = [];
    render(<NameChangeRequestsPage />);
    expect(screen.getAllByText('No requests waiting.')).toHaveLength(1);
    expect(screen.queryByRole('heading', { name: 'Name' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Address' })).toBeNull();
    expect(screen.queryByText('No name changes waiting.')).toBeNull();
    expect(screen.queryByText('No address changes waiting.')).toBeNull();
  });

  it('renders a single h1 "Change requests" with Name and Address sub-headings', () => {
    h.shops = [shop({ pendingAddressChange: addressChange })];
    render(<NameChangeRequestsPage />);
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toBe('Change requests');
    expect(screen.queryByText('Name Change Requests')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Name' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Address' })).toBeTruthy();
  });

  it('hides actions for read-only operators', () => {
    h.canWrite = false;
    h.shops = [shop({ pendingAddressChange: addressChange })];
    render(<NameChangeRequestsPage />);
    openRow('address');
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('2 New Rd, 2222 Newville, NSW, AU', { selector: 'span' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull();
  });
});

describe('NameChangeRequestsPage — layout', () => {
  it('shows an empty section inside a card', () => {
    h.shops = [shop({ pendingNameChange: nameChange })];
    render(<NameChangeRequestsPage />);
    expect(screen.getByText('No address changes waiting.').closest('.glass-card')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Name' }).closest('.glass-card')).not.toBeNull();
  });

  it('shows the combined empty state inside a card', () => {
    h.shops = [];
    render(<NameChangeRequestsPage />);
    expect(screen.getByText('No requests waiting.').closest('.glass-card')).not.toBeNull();
  });

  it('puts the heading and the table in the same card', () => {
    h.shops = [shop({ pendingNameChange: nameChange })];
    render(<NameChangeRequestsPage />);
    const card = screen.getByRole('heading', { name: 'Name' }).closest('.glass-card')!;
    expect(card.querySelector('table')).not.toBeNull();
  });

  it('opens the name panel from the Review button, once', () => {
    h.shops = [shop({ pendingNameChange: nameChange })];
    render(<NameChangeRequestsPage />);
    const row = screen.getByLabelText('Open name change request for Shop One');
    fireEvent.click(within(row).getByRole('button', { name: 'Review' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByText('Requested slug')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeTruthy();
  });

  it('opens the address panel from the Review button', () => {
    h.shops = [shop({ pendingAddressChange: addressChange })];
    render(<NameChangeRequestsPage />);
    const row = screen.getByLabelText('Open address change request for Shop One');
    fireEvent.click(within(row).getByRole('button', { name: 'Review' }));
    expect(screen.getByText('Requested address')).toBeTruthy();
    expect(screen.getAllByText('2 New Rd, 2222 Newville, NSW, AU')).toHaveLength(2); // table + panel
  });
});

describe('NameChangeRequestsPage — side panel', () => {
  it('has no inline Approve/Reject buttons and no panel until a row is opened', () => {
    h.shops = [shop({ pendingNameChange: nameChange })];
    render(<NameChangeRequestsPage />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });

  it('opens a name row: details, no tabs for a single request, X closes', () => {
    h.shops = [shop({ pendingNameChange: nameChange })];
    render(<NameChangeRequestsPage />);
    openRow('name');
    const dialog = within(screen.getByRole('dialog', { name: 'Change request' }));
    expect(dialog.getByRole('heading', { name: 'Shop One' })).toBeTruthy();
    expect(dialog.getByText('New Name')).toBeTruthy();
    expect(dialog.getByText('new-name')).toBeTruthy();
    expect(dialog.getByText('Nina Namer')).toBeTruthy();
    expect(dialog.getByText('Requested At')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Change request sections' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close change request panel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens an address row with current vs requested address', () => {
    h.shops = [shop({ pendingAddressChange: addressChange })];
    render(<NameChangeRequestsPage />);
    openRow('address');
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText('1 Old St, 1111 Oldtown, AU')).toBeTruthy();
    expect(dialog.getByText('2 New Rd, 2222 Newville, NSW, AU')).toBeTruthy();
    expect(dialog.getByText('Rita Requester')).toBeTruthy();
  });

  it('closes on Escape', () => {
    h.shops = [shop({ pendingNameChange: nameChange })];
    render(<NameChangeRequestsPage />);
    openRow('name');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a shop with both requests shows both tabs, opening on the clicked row’s type', () => {
    h.shops = [shop({ pendingNameChange: nameChange, pendingAddressChange: addressChange })];
    render(<NameChangeRequestsPage />);
    openRow('address');
    const nav = screen.getByRole('navigation', { name: 'Change request sections' });
    expect(within(nav).getByRole('button', { name: /Name/ })).toBeTruthy();
    expect(within(nav).getByRole('button', { name: /Address/ }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByText('Requested address')).toBeTruthy();
    fireEvent.click(within(nav).getByRole('button', { name: /Name/ }));
    expect(screen.getByText('Requested name')).toBeTruthy();
    expect(screen.queryByText('Requested address')).toBeNull();
  });

  it('approving a name change calls the mutation and closes the panel', async () => {
    h.shops = [shop({ pendingNameChange: nameChange })];
    render(<NameChangeRequestsPage />);
    openRow('name');
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(h.approveName).toHaveBeenCalledWith({ shopId: 's1' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('rejecting a name change calls the mutation and closes the panel', async () => {
    h.shops = [shop({ pendingNameChange: nameChange })];
    render(<NameChangeRequestsPage />);
    openRow('name');
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(h.rejectName).toHaveBeenCalledWith({ shopId: 's1' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('approving an address change closes the panel', async () => {
    h.shops = [shop({ pendingAddressChange: addressChange })];
    render(<NameChangeRequestsPage />);
    openRow('address');
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(h.approveAddr).toHaveBeenCalledWith({ shopId: 's1' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the panel open and shows the error when the decision fails', async () => {
    h.approveName.mockReturnValue({ unwrap: () => Promise.reject(new Error('boom')) });
    h.shops = [shop({ pendingNameChange: nameChange })];
    render(<NameChangeRequestsPage />);
    openRow('name');
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Failed to approve name change');
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows name details read-only without Approve/Reject', () => {
    h.canWrite = false;
    h.shops = [shop({ pendingNameChange: nameChange })];
    render(<NameChangeRequestsPage />);
    openRow('name');
    expect(within(screen.getByRole('dialog')).getByText('New Name')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull();
  });
});
