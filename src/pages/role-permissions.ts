import type { ShopPermission } from '../services/api';

export const PERMISSION_ROWS: Array<{ key: ShopPermission; label: string }> = [
  { key: 'view_orders', label: 'View orders' },
  { key: 'refund_orders', label: 'Refund orders' },
  { key: 'view_reports', label: 'View reports and takings' },
  { key: 'manage_menu', label: 'Edit menu and prices' },
  { key: 'manage_stock', label: 'Switch dishes on and off (sold out)' },
  { key: 'manage_shop', label: 'Restaurant settings' },
  { key: 'manage_staff', label: 'Manage staff logins' },
  { key: 'manage_billing', label: 'Billing and payments' },
  { key: 'view_audit', label: 'View activity log' },
];

/** Adds `key` if absent, removes it if present. Other keys — including ones this UI has no row
 *  for — are left untouched, so saving never strips a permission the page cannot display. */
export function togglePermission<P extends string>(current: readonly P[], key: P): P[] {
  return current.includes(key) ? current.filter((p) => p !== key) : [...current, key];
}

export interface RolePermissionSets {
  manager: ShopPermission[];
  staff: ShopPermission[];
}

const ROLE_NAMES: Array<{ role: keyof RolePermissionSets; name: string }> = [
  { role: 'manager', name: 'Manager' },
  { role: 'staff', name: 'Staff' },
];

/** Plain-words list of what a save would change for managers and staff (empty when nothing differs). */
export function summarizeRolePermissionChanges(before: RolePermissionSets, after: RolePermissionSets): string[] {
  const labelOf = (key: string) => PERMISSION_ROWS.find((r) => r.key === key)?.label ?? key;
  const lines: string[] = [];
  for (const { role, name } of ROLE_NAMES) {
    const was = new Set<string>(before[role]);
    const now = new Set<string>(after[role]);
    for (const key of after[role]) {
      if (!was.has(key)) lines.push(`${name} can now ${labelOf(key)}.`);
    }
    for (const key of before[role]) {
      if (!now.has(key)) lines.push(`${name} can no longer ${labelOf(key)}.`);
    }
  }
  return lines;
}
