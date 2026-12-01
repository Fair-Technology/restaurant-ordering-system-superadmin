export const LIMIT_KEYS = ['ORDERS_PER_MONTH', 'STAFF_ACCOUNTS'] as const;
export type LimitKey = (typeof LIMIT_KEYS)[number];

export const LIMIT_KEY_LABELS: Record<LimitKey, string> = {
  ORDERS_PER_MONTH: 'Orders per month',
  STAFF_ACCOUNTS: 'Staff accounts',
};

/** Human label for a limit key, or the raw key if unmapped. */
export function limitKeyLabel(key: string): string {
  return (LIMIT_KEY_LABELS as Record<string, string>)[key] ?? key;
}

/** A date-only input means "through the end of that day" in the superadmin's local time. */
export function endOfDayIso(date: string): string {
  return new Date(`${date}T23:59:59`).toISOString();
}

export function limitLabel(value: number): string {
  return value === -1 ? 'unlimited' : String(value);
}

/** Validation for "Apply Override" (plan override). Returns the error to show, or null. */
export function planOverrideError(selectedPlanId: string, reason: string, duration: string): string | null {
  if (!selectedPlanId) return 'Please select a plan';
  if (!reason.trim()) return 'Override reason is required';
  if (!(OVERRIDE_DURATIONS as readonly string[]).includes(duration)) return 'Please select a duration';
  return null;
}

export const OVERRIDE_DURATIONS = ['1_month', '3_months', 'unlimited'] as const;
export type OverrideDurationValue = (typeof OVERRIDE_DURATIONS)[number];

export const OVERRIDE_DURATION_LABELS: Record<OverrideDurationValue, string> = {
  '1_month': '1 month',
  '3_months': '3 months',
  unlimited: 'Unlimited',
};

/** Mirrors the backend's overrideDurationToExpiresAt (UTC months) so the two never disagree. Null = no end date. */
export function overrideEndDate(duration: string, now: Date = new Date()): Date | null {
  const months = duration === '1_month' ? 1 : duration === '3_months' ? 3 : 0;
  if (!months) return null;
  const end = new Date(now.getTime());
  end.setUTCMonth(end.getUTCMonth() + months);
  return end;
}

/** The body sent to POST .../subscription/override. */
export function buildOverrideBody(planId: string, reason: string, duration: OverrideDurationValue) {
  return { planId, overrideReason: reason.trim(), duration };
}

/** Plans an operator may assign: the one in force or higher (by sortOrder), lowest first. No threshold = all. */
export function eligibleOverridePlans<T extends { sortOrder: number }>(
  plans: T[],
  inForceSortOrder: number | null | undefined,
): T[] {
  const list = inForceSortOrder == null ? [...plans] : plans.filter((p) => p.sortOrder >= inForceSortOrder);
  return list.sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Warning when the plan a shop reverts to has an order limit it has already used up this month. */
export function orderLimitWarning(
  acceptedOrderCount: number,
  revertPlanLimit: number | null | undefined,
  revertPlanName = 'that plan',
): string | null {
  if (revertPlanLimit == null || revertPlanLimit === -1) return null;
  if (acceptedOrderCount < revertPlanLimit) return null;
  return `This shop has already used ${acceptedOrderCount} of ${revertPlanLimit} orders allowed this month on ${revertPlanName}. New orders will stop until next month.`;
}

/** Validation for "Set Limit Override". Returns the error to show, or null. */
export function limitOverrideError(limitValue: string, reason: string, unlimited = false): string | null {
  // "Unlimited" is its own checkbox (sent as -1), so the typed value is ignored when it is ticked.
  if (!unlimited) {
    const value = Number(limitValue);
    if (limitValue.trim() === '' || !Number.isInteger(value) || value < 0) {
      return 'Enter a whole number, 0 or higher';
    }
  }
  if (!reason.trim()) return 'Reason is required';
  return null;
}

/**
 * The body sent to PUT .../limit-override. It carries exactly one limit: the backend
 * REPLACES the shop's whole limitOverride with this list, so setting one key drops any
 * other key that was overridden before.
 */
export function buildLimitOverrideBody(
  key: LimitKey,
  limitValue: string,
  reason: string,
  expiresAt: string,
  unlimited = false,
) {
  return {
    limits: [{ key, value: unlimited ? -1 : Number(limitValue) }],
    reason: reason.trim(),
    expiresAt: expiresAt ? endOfDayIso(expiresAt) : null,
  };
}
