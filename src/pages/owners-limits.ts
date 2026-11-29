import type { OwnerSummaryDto } from '../services/api';

export const OWNERS_PAGE_SIZE = 20;
export const SEARCH_DEBOUNCE_MS = 300;

/** A plain positive integer (>= 1), as typed. Rejects empty, 0, negatives, decimals and exponents. */
export function parsePositiveInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

/** "At limit" never applies to unlimited (-1) owners. */
export function isAtLimit(owner: Pick<OwnerSummaryDto, 'shopCount' | 'effectiveLimit'>): boolean {
  return owner.effectiveLimit !== -1 && owner.shopCount >= owner.effectiveLimit;
}

/** Single "Shop limit" column label: "<limit> (default)" when following the
 * global default (maxShops === null), otherwise "<limit> (custom)" — including
 * when the custom value is Unlimited. */
export function shopLimitLabel(owner: Pick<OwnerSummaryDto, 'maxShops' | 'effectiveLimit'>): string {
  const limitText = owner.effectiveLimit === -1 ? 'Unlimited' : String(owner.effectiveLimit);
  return `${limitText} (${owner.maxShops === null ? 'default' : 'custom'})`;
}
