// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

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
  });

  it('approve calls the approve mutation with the shopId', async () => {
    h.shops = [shop({ pendingAddressChange: addressChange })];
    render(<NameChangeRequestsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(h.approveAddr).toHaveBeenCalledWith({ shopId: 's1' }));
    expect(h.approveName).not.toHaveBeenCalled();
  });

  it('reject calls the reject mutation with the shopId', async () => {
    h.shops = [shop({ pendingAddressChange: addressChange })];
    render(<NameChangeRequestsPage />);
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
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });
});
