import type { ShopSummaryDto } from '../services/api';

export type ShopStatusKind = 'online' | 'offline-owner' | 'offline-legal' | 'offline-platform';

export interface ShopStatus {
  kind: ShopStatusKind;
  label: string;
  ordersPaused: boolean;
}

type StatusInput = Partial<
  Pick<ShopSummaryDto, 'isPaused' | 'ordersPaused' | 'offlineBySuperadmin' | 'offlineLegalOverdue'>
>;

/** Offline because required legal documents are overdue — authoritative backend flag. */
export const isLegalOverdueOffline = (shop: StatusInput): boolean => shop.offlineLegalOverdue === true;

/** Precedence: platform lock > documents overdue > owner pause > online. */
export const getShopStatus = (shop: StatusInput): ShopStatus => {
  const ordersPaused = shop.ordersPaused === true;
  if (shop.offlineBySuperadmin) {
    return { kind: 'offline-platform', label: 'Offline (platform)', ordersPaused };
  }
  if (isLegalOverdueOffline(shop)) {
    return { kind: 'offline-legal', label: 'Offline (documents overdue)', ordersPaused };
  }
  if (shop.isPaused) {
    return { kind: 'offline-owner', label: 'Offline (owner)', ordersPaused };
  }
  return { kind: 'online', label: 'Online', ordersPaused };
};

/** True when the shop is fully online — not paused by the owner, not offline for any reason. */
export const isRunningShop = (shop: StatusInput): boolean => getShopStatus(shop).kind === 'online';

/** Row action label for toggling the platform offline lock. */
export const offlineActionLabel = (
  shop: StatusInput,
  status: Pick<ShopStatus, 'kind'>,
): string => {
  if (shop.offlineBySuperadmin) return 'Bring back online';
  return status.kind === 'offline-owner' || status.kind === 'offline-legal' ? 'Block from going online' : 'Take offline';
};

export const SUPERADMIN_REASON_MAX = 500;

/** Pill colours per status kind, shared by the shops list and the shop panel header. */
export const STATUS_STYLE: Record<ShopStatusKind, string> = {
  online: 'bg-green-100 text-green-700',
  'offline-owner': 'bg-amber-100 text-amber-700',
  'offline-legal': 'bg-orange-100 text-orange-700',
  'offline-platform': 'bg-red-100 text-red-700',
};
