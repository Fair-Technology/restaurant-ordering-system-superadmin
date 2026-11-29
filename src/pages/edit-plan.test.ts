import { describe, expect, it } from 'vitest';
import { summarizePlanChanges, type PlanFormValues } from './edit-plan';

const base: PlanFormValues = {
  name: 'Pro',
  isVisible: true,
  sortOrder: 2,
  limits: [{ key: 'ORDERS_PER_MONTH', value: 100 }],
};

describe('summarizePlanChanges', () => {
  it('is empty for a no-op', () => {
    expect(summarizePlanChanges(base, { ...base, limits: [{ key: 'ORDERS_PER_MONTH', value: 100 }] })).toEqual([]);
  });

  it('reports name, visibility and sort order', () => {
    expect(summarizePlanChanges(base, { ...base, name: 'Plus', isVisible: false, sortOrder: 5 })).toEqual([
      'Name: "Pro" → "Plus"',
      'Visible in plan selector: Yes → No',
      'Sort order: 2 → 5',
    ]);
  });

  it('reports the reverse visibility change', () => {
    expect(summarizePlanChanges({ ...base, isVisible: false }, base)).toEqual(['Visible in plan selector: No → Yes']);
  });

  it('reports added, removed and changed limits, showing -1 as unlimited', () => {
    const after: PlanFormValues = {
      ...base,
      limits: [
        { key: 'ORDERS_PER_MONTH', value: -1 },
        { key: 'STAFF_ACCOUNTS', value: 3 },
      ],
    };
    expect(summarizePlanChanges(base, after)).toEqual([
      'Orders per month: 100 → unlimited',
      '+ Added limit: Staff accounts = 3',
    ]);
    expect(summarizePlanChanges(after, { ...base, limits: [] })).toEqual([
      '− Removed limit: Orders per month',
      '− Removed limit: Staff accounts',
    ]);
  });

  it('does not depend on limit order', () => {
    const a = { ...base, limits: [{ key: 'A', value: 1 }, { key: 'B', value: 2 }] };
    const b = { ...base, limits: [{ key: 'B', value: 2 }, { key: 'A', value: 1 }] };
    expect(summarizePlanChanges(a, b)).toEqual([]);
  });
});
