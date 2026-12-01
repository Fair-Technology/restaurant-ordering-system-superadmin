import type {
  ContentReport,
  NearOrderLimitRowDto,
  PaymentFailedRowDto,
  PlatformLegalIdentityDto,
  RejectionWatchRowDto,
  ShopSummaryDto,
} from '../services/api';
import { daysSince, formatDate, formatWaiting, isOverdueWaiting } from '../utils/date';
import { dateOnlyToIso, legalBadge } from './shop-legal';
import { getShopStatus, isRunningShop } from './shop-status';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Joins up to `max` names with ", " and appends " +N more" for the rest. */
export const joinNames = (names: string[], max = 2): string => {
  if (names.length <= max) return names.join(', ');
  return `${names.slice(0, max).join(', ')} +${names.length - max} more`;
};

/** Picks singular or plural noun by count. Plural defaults to singular + 's'. */
export const pluralize = (count: number, singular: string, plural: string = `${singular}s`): string =>
  count === 1 ? singular : plural;

export const selectChangeRequests = (
  shops: ShopSummaryDto[],
): { count: number; items: { shopId: string; label: string }[] } => {
  const items = shops
    .filter((s) => (s.pendingNameChange != null || s.pendingAddressChange != null) && !s.isDeleted)
    .map((s) => ({
      shopId: s.id,
      label: `${s.name} - ${s.pendingAddressChange != null ? 'new address' : 'new name'}`,
    }));
  return { count: items.length, items };
};

export const selectAutoPaused = (shops: ShopSummaryDto[]): { count: number; names: string[] } => {
  const names = shops.filter((s) => s.ordersAutoPaused != null && !s.isDeleted).map((s) => s.name);
  return { count: names.length, names };
};

export const selectLegalOverdue = (shops: ShopSummaryDto[]): { count: number; names: string[] } => {
  const names = shops
    .filter((s) => !s.isDeleted && legalBadge(s.legalSummary)?.kind === 'overdue')
    .map((s) => s.name);
  return { count: names.length, names };
};

export interface LegalDueSoon {
  count: number;
  names: string[];
  earliestDate: string | null; // 'YYYY-MM-DD' or null when no shop has a known date
}

/** Shops that must still accept a document but are not overdue yet (overdue wins in legalBadge). */
export const selectLegalDueSoon = (shops: ShopSummaryDto[]): LegalDueSoon => {
  const waiting = shops.filter(
    (s) => !s.isDeleted && isRunningShop(s) && legalBadge(s.legalSummary)?.kind === 'waiting',
  );
  const names = waiting.map((s) => s.name);
  const dates = waiting
    .map((s) => legalBadge(s.legalSummary))
    .filter((b): b is { kind: 'waiting'; from: string | null } => b?.kind === 'waiting')
    .map((b) => b.from)
    .filter((d): d is string => !!d)
    .sort();
  return { count: names.length, names, earliestDate: dates[0] ?? null };
};

export const formatLegalDueSoonLabel = (count: number, earliestDate: string | null): string =>
  earliestDate
    ? `${pluralize(count, 'restaurant')} must accept documents by ${formatDate(dateOnlyToIso(earliestDate))}`
    : `${pluralize(count, 'restaurant')} must accept documents soon`;

/** The API returns every shop, flagged first; only shops with a non-empty flags array count. */
export const selectDeclineWatchCount = (rows: RejectionWatchRowDto[]): number =>
  rows.filter((r) => r.rejections.flags.length > 0).length;

export const selectRestaurantCounts = (
  shops: ShopSummaryDto[],
  now: number = Date.now(),
): { online: number; offline: number; newLast30Days: number } => {
  let online = 0;
  let offline = 0;
  let newLast30Days = 0;
  for (const s of shops) {
    if (s.isDeleted) continue;
    if (getShopStatus(s).kind === 'online') online += 1;
    else offline += 1;
    if (now - new Date(s.createdAt).getTime() <= 30 * DAY_MS) newLast30Days += 1;
  }
  return { online, offline, newLast30Days };
};

export const formatNearOrderLimitSubtext = (row: NearOrderLimitRowDto): string =>
  `${row.name} - ${row.acceptedOrderCount} of ${row.limit}`;

export const formatPaymentFailedSubtext = (row: PaymentFailedRowDto): string =>
  `${row.name} - ${row.daysLeft} ${row.daysLeft === 1 ? 'day' : 'days'} left`;

export const isLegalIdentityIncomplete = (identity: PlatformLegalIdentityDto): boolean =>
  [identity.platformName, identity.operator.legalName, identity.operator.address, identity.operator.email].some(
    (v) => (v ?? '').trim() === '',
  );

export interface OldestReportAge {
  label: string; // e.g. "oldest waiting 16 days" / "oldest today"
  overdue: boolean;
}

/** Oldest age among received (undecided) reports, or null when there are none / no usable date. */
export function selectOldestReportAge(reports: ContentReport[], now: Date = new Date()): OldestReportAge | null {
  let oldest: number | null = null;
  for (const r of reports) {
    if (r.status !== 'received') continue;
    const days = daysSince(r.receivedAt, now);
    if (days != null && (oldest == null || days > oldest)) oldest = days;
  }
  if (oldest == null) return null;
  return { label: `oldest ${formatWaiting(oldest)}`, overdue: isOverdueWaiting(oldest) };
}
