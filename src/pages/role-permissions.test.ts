import { describe, expect, it } from 'vitest';
import { PERMISSION_ROWS, summarizeRolePermissionChanges, togglePermission } from './role-permissions';

describe('togglePermission — the platform-wide manager/staff permission matrix', () => {
  it('adds a missing key', () => {
    expect(togglePermission(['view_orders'], 'refund_orders')).toEqual(['view_orders', 'refund_orders']);
  });

  it('removes a present key', () => {
    expect(togglePermission(['view_orders', 'refund_orders'], 'refund_orders')).toEqual(['view_orders']);
  });

  it('toggling twice restores the original set', () => {
    const start = ['view_orders', 'manage_menu'];
    expect(togglePermission(togglePermission(start, 'manage_billing'), 'manage_billing')).toEqual(start);
  });

  it('preserves keys this page has no row for, so a save cannot silently strip them for every tenant', () => {
    const fromServer = ['view_orders', 'future_permission'];
    expect(togglePermission(fromServer, 'view_orders')).toEqual(['future_permission']);
  });

  it('does not mutate the input array', () => {
    const start = ['view_orders'];
    togglePermission(start, 'refund_orders');
    togglePermission(start, 'view_orders');
    expect(start).toEqual(['view_orders']);
  });

  it('never produces duplicates', () => {
    let list: string[] = [];
    for (let i = 0; i < 5; i++) list = togglePermission(list, 'view_orders');
    expect(list).toEqual(['view_orders']);
  });
});

describe('PERMISSION_ROWS', () => {
  it('has unique keys', () => {
    const keys = PERMISSION_ROWS.map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('includes the money-moving permissions', () => {
    const keys = PERMISSION_ROWS.map((r) => r.key);
    expect(keys).toContain('refund_orders');
    expect(keys).toContain('manage_billing');
  });

  it('offers the stock-only permission so a shop can grant it without menu rights', () => {
    expect(PERMISSION_ROWS.map((r) => r.key)).toContain('manage_stock');
  });
});

describe('summarizeRolePermissionChanges', () => {
  const same = { manager: ['view_orders'], staff: ['view_orders'] } as const;
  const clone = (v: { manager: readonly string[]; staff: readonly string[] }) =>
    ({ manager: [...v.manager], staff: [...v.staff] }) as Parameters<typeof summarizeRolePermissionChanges>[0];

  it('is empty for a no-op', () => {
    expect(summarizeRolePermissionChanges(clone(same), clone(same))).toEqual([]);
  });

  it('reports a gained permission', () => {
    const after = clone(same);
    after.manager.push('refund_orders');
    expect(summarizeRolePermissionChanges(clone(same), after)).toEqual(['Manager can now Refund orders.']);
  });

  it('reports a lost permission', () => {
    const after = clone(same);
    after.staff = [];
    expect(summarizeRolePermissionChanges(clone(same), after)).toEqual(['Staff can no longer View orders.']);
  });

  it('reports both, per role, and skips roles with no change', () => {
    const after = clone(same);
    after.manager = ['manage_billing'];
    expect(summarizeRolePermissionChanges(clone(same), after)).toEqual([
      'Manager can now Billing and payments.',
      'Manager can no longer View orders.',
    ]);
  });

  it('ignores ordering', () => {
    const before = { manager: ['view_orders', 'manage_menu'], staff: [] } as Parameters<typeof summarizeRolePermissionChanges>[0];
    const after = { manager: ['manage_menu', 'view_orders'], staff: [] } as Parameters<typeof summarizeRolePermissionChanges>[0];
    expect(summarizeRolePermissionChanges(before, after)).toEqual([]);
  });
});
