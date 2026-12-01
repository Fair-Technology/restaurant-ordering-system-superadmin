// @vitest-environment jsdom
// useBlocker needs a data router and jsdom cannot fire a real beforeunload/blocked navigation here, so the
// guard hook is stubbed; the dirty tracking, Save gating, confirm dialog and failed-save behaviour are real.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));

const update = vi.fn();
const roles = { manager: ['view_orders'], staff: ['view_orders'], updatedAt: null };
vi.mock('../services/api', () => ({
  useGetShopByIdQuery: () => ({ data: undefined }),
  useGetRolePermissionsQuery: () => ({ data: roles, isLoading: false, isError: false }),
  useUpdateRolePermissionsMutation: () => [update, { isLoading: false }],
}));

import { RolePermissionsPage } from './RolePermissionsPage';
import { PERMISSION_ROWS } from './role-permissions';

const saveButton = () => screen.getByRole('button', { name: 'Save Changes' }) as HTMLButtonElement;
// Rows: [Owner (disabled), Manager, Staff]; first row is "View orders", second "Refund orders".
const managerBox = (row: number) => within(screen.getByRole('table')).getAllByRole('checkbox').filter((_, i) => i % 3 === 1)[row];

describe('RolePermissionsPage mobile list', () => {
  afterEach(cleanup);
  it('shows Owner, Manager and Staff checkboxes for every permission, wired to the same state', () => {
    render(<RolePermissionsPage />);
    const list = within(screen.getByTestId('roles-mobile-list'));
    expect(list.getAllByRole('checkbox').length).toBe(PERMISSION_ROWS.length * 3);
    const staff = list.getByLabelText('Refund orders: Staff') as HTMLInputElement;
    expect(staff.checked).toBe(false);
    fireEvent.click(staff);
    expect(staff.checked).toBe(true);
    expect(saveButton().disabled).toBe(false);
  });
});

describe('RolePermissionsPage desktop accessible names', () => {
  afterEach(cleanup);
  it('gives every desktop table checkbox the same accessible name as the phone list', () => {
    render(<RolePermissionsPage />);
    const table = within(screen.getByRole('table'));
    expect(table.getAllByRole('checkbox').length).toBe(PERMISSION_ROWS.length * 3);
    for (const row of PERMISSION_ROWS) {
      for (const who of ['Owner', 'Manager', 'Staff']) {
        expect(table.getByLabelText(`${row.label}: ${who}`)).toBeTruthy();
      }
    }
    expect(table.getByLabelText('View orders: Manager')).toBeTruthy();
    expect(table.getByLabelText('Refund orders: Staff')).toBeTruthy();
  });
});

describe('RolePermissionsPage save guard', () => {
  afterEach(() => {
    cleanup();
    update.mockReset();
  });

  it('disables Save until something changes, and again when the change is reverted', () => {
    render(<RolePermissionsPage />);
    expect(saveButton().disabled).toBe(true);
    expect(screen.queryByText('Not saved yet')).toBeNull();
    fireEvent.click(managerBox(1));
    expect(saveButton().disabled).toBe(false);
    expect(screen.getByText('Not saved yet')).toBeTruthy();
    fireEvent.click(managerBox(1));
    expect(saveButton().disabled).toBe(true);
  });

  it('opens a confirm dialog listing the change and sends nothing until Confirm; Cancel sends nothing', () => {
    render(<RolePermissionsPage />);
    fireEvent.click(managerBox(1));
    fireEvent.click(saveButton());
    expect(screen.getByText('Save role permissions?')).toBeTruthy();
    expect(screen.getByText('Manager can now Refund orders.')).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Save role permissions?')).toBeNull();
    expect(update).not.toHaveBeenCalled();
  });

  it('keeps the edits and the dialog (with the error) when the save fails', async () => {
    update.mockReturnValue({ unwrap: () => Promise.reject({ data: { error: 'Nope' } }) });
    render(<RolePermissionsPage />);
    fireEvent.click(managerBox(1));
    fireEvent.click(saveButton());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(screen.getByText('Nope')).toBeTruthy());
    expect((managerBox(1) as HTMLInputElement).checked).toBe(true);
  });
});

describe('RolePermissionsPage layout', () => {
  afterEach(cleanup);
  it('wraps the table card and Save row in one 720px, left-aligned column', () => {
    render(<RolePermissionsPage />);
    const wrap = screen.getByTestId('roles-content');
    expect(wrap.className).toContain('max-w-[720px]');
    expect(wrap.className).not.toContain('mx-auto');
    expect(within(wrap).getByRole('table')).toBeTruthy();
    expect(within(wrap).getByRole('button', { name: 'Save Changes' })).toBeTruthy();
  });
});
