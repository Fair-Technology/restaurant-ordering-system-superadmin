/**
 * Human labels for audit-log entries on the shop Activity Log.
 * Action labels are lowercase sentence fragments that read as "<actor> <label> <entity name>".
 */

/** Backend `area` values accepted by GET /shops/{shopId}/audit; 'all' is a client-only
 *  sentinel meaning "omit the param". Keep in sync by hand with `AUDIT_AREAS` in
 *  rs-backend's `src/domain/audit/auditAreas.ts` — it cannot be imported cross-repo. */
export const AREA_FILTERS = ['all', 'menu', 'orders', 'shop', 'discounts', 'staff', 'subscription'] as const;
export type AreaFilter = (typeof AREA_FILTERS)[number];

export const AREA_LABELS: Record<AreaFilter, string> = {
  all: 'All types',
  menu: 'Menu',
  orders: 'Orders',
  shop: 'Shop',
  discounts: 'Discounts',
  staff: 'Staff',
  subscription: 'Subscription',
};

export const ENTITY_TYPE_LABELS: Record<string, string> = {
  product: 'Product',
  category: 'Category',
  shop: 'Shop',
  staff: 'Staff',
  subscription: 'Subscription',
  customer: 'Customer',
  order: 'Order',
  optionGroup: 'Option group',
  reference_lists: 'Reference list',
  role_permissions: 'Role permissions',
  platform_legal_identity: 'Platform legal identity',
  systemConfig: 'Platform setting',
  coverImageLibrary: 'Cover image library',
  user: 'User',
};

export const ENTITY_TYPE_COLORS: Record<string, string> = {
  product: 'bg-blue-100 text-blue-700',
  category: 'bg-green-100 text-green-700',
  shop: 'bg-purple-100 text-purple-700',
  staff: 'bg-orange-100 text-orange-700',
  subscription: 'bg-pink-100 text-pink-700',
  customer: 'bg-teal-100 text-teal-700',
  order: 'bg-amber-100 text-amber-700',
  optionGroup: 'bg-cyan-100 text-cyan-700',
  systemConfig: 'bg-slate-100 text-slate-700',
  coverImageLibrary: 'bg-rose-100 text-rose-700',
  user: 'bg-lime-100 text-lime-700',
};

export const ACTION_LABELS: Record<string, string> = {
  'product.create': 'created product',
  'product.update': 'updated product',
  'product.delete': 'deleted product',
  'category.create': 'created category',
  'category.update': 'updated category',
  'category.delete': 'deleted category',
  'shop.update': 'updated shop',
  'shop.logo': 'updated shop logo',
  'shop.legal_update': 'updated legal pages',
  'shop.dpa_accept': 'accepted the data processing agreement',
  'shop.platform_terms_accept': 'accepted the platform terms',
  'shop.privacy_notice_accept': 'agreed to the privacy notice',
  'shop.legal_takedown': 'took the shop offline because documents were overdue',
  'shop.data_export': 'exported restaurant data',
  'shop.invoice_archive': 'downloaded a month of invoices',
  'customer.erase': 'anonymised a customer',
  'shop.order_settings_update': 'updated order settings',
  'shop.busy_mode': 'switched busy mode',
  'shop.cover_image': 'updated cover image',
  'shop.cover_image_remove': 'removed cover image',
  'order.refund': 'refunded an order',
  'order.accept': 'accepted an order',
  'order.decline': 'declined an order',
  // Written by the system actor when a maintenance backfill recomputes an order's charges.
  'order.charges_backfilled': 'backfilled order charges',
  'optionGroup.create': 'created an option group',
  'optionGroup.update': 'updated an option group',
  'optionGroup.delete': 'deleted an option group',
  'optionGroup.option.enable': 'made an option available',
  'optionGroup.option.disable': 'made an option unavailable',
  'promotion.code_create': 'created a discount code',
  'promotion.code_delete': 'deleted a discount code',
  'promotion.code_update': 'switched a discount code on or off',
  'promotion.loyalty_update': 'changed the loyalty vouchers',
  'combo.create': 'created a combo',
  'combo.update': 'changed a combo',
  'subscription.override': 'changed the plan by hand',
  'subscription.cancelScheduled': 'scheduled a downgrade to the free plan',
  'subscription.cancelResumed': 'kept the paid plan',
  'subscription.limit_override': 'changed a plan limit for this restaurant',
  'subscription.limit_override_clear': "removed the restaurant's limit override",
  'subscription.upgrade': 'upgraded the plan',
  'subscription.change_scheduled': 'scheduled a downgrade',
  'subscription.change_cancelled': 'cancelled a scheduled downgrade',
  'subscription.payment_retried': 'paid an overdue invoice',
  'subscription.override_expired': 'manual plan expired',
  'subscription.override_removed': 'removed the manually assigned plan',
  'shop.delete': 'deleted the restaurant',
  'shop.restore': 'restored the restaurant',
  // Superadmin sets how many missed orders in a row auto-pause ordering (0 = off); it does not pause.
  'shop.missed_orders_pause_limit': 'changed the missed-orders auto-pause limit',
  // Written by the system actor when the missed-orders streak hits the limit.
  'shop.orders_auto_paused': 'auto-paused ordering after missed orders',
  // Same action for taking the shop offline and for lifting it; the change rows show which.
  'shop.offline_by_superadmin': 'took the restaurant offline or back online',
  'shop.nameChange.requested': 'requested a name change',
  'shop.nameChange.approved': 'approved a name change',
  'shop.nameChange.rejected': 'rejected a name change',
  'staff.create': 'created a staff account',
  'staff.update': 'updated a staff account',
  'staff.delete': 'deleted a staff account',
  'staff.password_reset': 'reset a staff password',
  'reference_lists.update': 'updated the reference lists',
  'role_permissions.update': 'updated role permissions',
  'platform_legal_identity.update': 'updated the platform legal identity',
  'category.dishOrder.update': 'changed the dish order',
  'category.comboOrder.update': 'changed the combo order',
  'config.auditLogRetentionDays.update': 'changed the audit log retention period',
  'config.emailEnabled.update': 'changed the email-sending setting',
  'config.maxShopsDefault.update': 'changed the default restaurant limit',
  'config.scheduleHorizonDays.update': 'changed the scheduling horizon',
  'config.supportEmail.update': 'changed the support email address',
  'order.cancel': 'cancelled an order',
  'platform.cover_image.delete': 'deleted a library cover image',
  'platform.cover_image.register': 'added a cover image to the library',
  'platform.cover_image.rename': 'renamed a library cover image',
  'platform.cover_image.set_default': 'changed the default cover image',
  'shop.addressChange.approved': 'approved an address change',
  'shop.addressChange.rejected': 'rejected an address change',
  'shop.addressChange.requested': 'requested an address change',
  'shop.address_override_by_superadmin': "overrode the restaurant's address",
  'shop.closures_update': 'changed closures',
  'shop.logo_remove': 'removed shop logo',
  'shop.online_toggle': 'switched the shop online or offline',
  'shop.orders_pause_toggle': 'paused or resumed orders',
  'shop.windDown': 'started a restaurant wind-down',
  'content_report.decided': 'decided a content report',
  'product.availability': 'changed product availability',
  'user.limits.update': "changed a user's limits",
};

/** Sentence fragment for an audit action; falls back to "performed <action>" for an
 *  action with no label, so an action rs-backend adds in the future never renders as
 *  a raw key before someone writes its label. */
export function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? `performed ${action}`;
}

/** Badge text for an audit entityType, or the raw value when there is no label. */
export function entityTypeLabel(entityType: string): string {
  return ENTITY_TYPE_LABELS[entityType] ?? entityType;
}

const GENERIC_DELETED_STAFF_LABEL = 'Deleted staff account';

/** Appends "(deleted)" to a real kept name; leaves the generic fallback untouched
 *  (it already says "deleted") and leaves a non-deleted label untouched. */
export function actorDisplayLabel(label: string, deleted: boolean): string {
  if (!deleted || label === GENERIC_DELETED_STAFF_LABEL) return label;
  return `${label} (deleted)`;
}
