import { describe, expect, it } from 'vitest';
import { AREA_FILTERS, AREA_LABELS, actionLabel, actorDisplayLabel, entityTypeLabel } from './shop-activity-labels';

const BACKEND_ACTIONS_ADDED = [
  'shop.delete',
  'shop.restore',
  'shop.missed_orders_pause_limit',
  'shop.orders_auto_paused',
  'shop.offline_by_superadmin',
  'shop.nameChange.requested',
  'shop.nameChange.approved',
  'shop.nameChange.rejected',
  'staff.create',
  'staff.update',
  'staff.delete',
  'staff.password_reset',
  'reference_lists.update',
  'role_permissions.update',
  'platform_legal_identity.update',
  'order.charges_backfilled',
  'optionGroup.create',
  'optionGroup.update',
  'optionGroup.delete',
  'optionGroup.option.enable',
  'optionGroup.option.disable',
  'category.dishOrder.update',
  'category.comboOrder.update',
  'config.auditLogRetentionDays.update',
  'config.emailEnabled.update',
  'config.maxShopsDefault.update',
  'config.scheduleHorizonDays.update',
  'config.supportEmail.update',
  'order.cancel',
  'platform.cover_image.delete',
  'platform.cover_image.register',
  'platform.cover_image.rename',
  'platform.cover_image.set_default',
  'shop.addressChange.approved',
  'shop.addressChange.rejected',
  'shop.addressChange.requested',
  'shop.address_override_by_superadmin',
  'shop.closures_update',
  'shop.logo_remove',
  'shop.online_toggle',
  'shop.orders_pause_toggle',
  'shop.windDown',
];

describe('actionLabel', () => {
  it('labels every audit action the backend writes that used to render raw', () => {
    for (const action of BACKEND_ACTIONS_ADDED) {
      const label = actionLabel(action);
      expect(label, action).not.toBe(action);
      expect(label.trim(), action).not.toBe('');
    }
  });
  it('keeps existing labels unchanged', () => {
    expect(actionLabel('shop.busy_mode')).toBe('switched busy mode');
    expect(actionLabel('product.create')).toBe('created product');
  });
  it('labels order accept and decline', () => {
    expect(actionLabel('order.accept')).toBe('accepted an order');
    expect(actionLabel('order.decline')).toBe('declined an order');
  });
  it('does not claim the pause-limit setting paused ordering', () => {
    expect(actionLabel('shop.missed_orders_pause_limit')).not.toMatch(/^paused/);
  });
  it('falls back to a readable generic label for an unknown action', () => {
    expect(actionLabel('shop.something_new')).toBe('performed shop.something_new');
  });
  it('labels the newly-added actions with plain English', () => {
    expect(actionLabel('shop.legal_takedown')).toBe('took the shop offline because documents were overdue');
    expect(actionLabel('shop.platform_terms_accept')).toBe('accepted the platform terms');
    expect(actionLabel('shop.privacy_notice_accept')).toBe('agreed to the privacy notice');
    expect(actionLabel('subscription.override_removed')).toBe('removed the manually assigned plan');
    expect(actionLabel('promotion.code_delete')).toBe('deleted a discount code');
  });
});

// Keep this list in sync whenever rs-backend adds/renames/removes an audit action.
const ALL_BACKEND_AUDIT_ACTIONS = [
  'category.comboOrder.update', 'category.create', 'category.delete', 'category.dishOrder.update',
  'category.update', 'combo.create', 'combo.update', 'config.auditLogRetentionDays.update',
  'config.emailEnabled.update', 'config.maxShopsDefault.update', 'config.scheduleHorizonDays.update',
  'config.supportEmail.update', 'content_report.decided', 'customer.erase', 'optionGroup.create',
  'optionGroup.delete', 'optionGroup.option.disable', 'optionGroup.option.enable', 'optionGroup.update',
  'order.accept', 'order.cancel', 'order.decline', 'order.refund', 'platform.cover_image.delete',
  'platform.cover_image.register', 'platform.cover_image.rename', 'platform.cover_image.set_default',
  'platform_legal_identity.update', 'product.availability', 'product.create', 'product.delete',
  'product.update', 'promotion.code_create', 'promotion.code_delete', 'promotion.code_update', 'promotion.loyalty_update',
  'reference_lists.update', 'role_permissions.update', 'shop.addressChange.approved',
  'shop.addressChange.rejected', 'shop.addressChange.requested', 'shop.address_override_by_superadmin',
  'shop.busy_mode', 'shop.closures_update', 'shop.cover_image', 'shop.cover_image_remove',
  'shop.data_export', 'shop.delete', 'shop.dpa_accept', 'shop.invoice_archive', 'shop.legal_takedown', 'shop.legal_update',
  'shop.logo', 'shop.logo_remove', 'shop.missed_orders_pause_limit', 'shop.nameChange.approved',
  'shop.nameChange.rejected', 'shop.nameChange.requested', 'shop.offline_by_superadmin',
  'shop.online_toggle', 'shop.order_settings_update', 'shop.orders_auto_paused',
  'shop.orders_pause_toggle', 'shop.platform_terms_accept', 'shop.privacy_notice_accept', 'shop.restore', 'shop.update', 'shop.windDown', 'staff.create',
  'staff.delete', 'staff.password_reset', 'staff.update', 'subscription.cancelResumed',
  'subscription.cancelScheduled', 'subscription.change_cancelled', 'subscription.change_scheduled',
  'subscription.limit_override', 'subscription.limit_override_clear', 'subscription.override',
  'subscription.override_expired', 'subscription.override_removed', 'subscription.payment_retried', 'subscription.upgrade',
  'user.limits.update',
];

describe('actionLabel — full backend action coverage', () => {
  it('has a non-raw label for every audit action rs-backend can write', () => {
    for (const action of ALL_BACKEND_AUDIT_ACTIONS) {
      const label = actionLabel(action);
      expect(label, action).not.toBe(action);
      expect(label.trim(), action).not.toBe('');
    }
  });
});

describe('entityTypeLabel', () => {
  it('labels the platform-level entity types', () => {
    expect(entityTypeLabel('reference_lists')).toBe('Reference list');
    expect(entityTypeLabel('role_permissions')).toBe('Role permissions');
    expect(entityTypeLabel('platform_legal_identity')).toBe('Platform legal identity');
  });
  it('keeps existing labels unchanged', () => {
    expect(entityTypeLabel('shop')).toBe('Shop');
    expect(entityTypeLabel('optionGroup')).toBe('Option group');
  });
  it('falls back to the raw value for an unknown entity type', () => {
    expect(entityTypeLabel('mystery_thing')).toBe('mystery_thing');
  });
});

describe('actorDisplayLabel', () => {
  it('suffixes a real kept name when deleted', () => {
    expect(actorDisplayLabel('Anna Müller', true)).toBe('Anna Müller (deleted)');
  });
  it('leaves the generic fallback unchanged when deleted', () => {
    expect(actorDisplayLabel('Deleted staff account', true)).toBe('Deleted staff account');
  });
  it('leaves any label unchanged when not deleted', () => {
    expect(actorDisplayLabel('Anna Müller', false)).toBe('Anna Müller');
    expect(actorDisplayLabel('Deleted staff account', false)).toBe('Deleted staff account');
  });
});

describe('AREA_FILTERS / AREA_LABELS', () => {
  it('lists exactly the backend areas, in order', () => {
    expect([...AREA_FILTERS]).toEqual(['all', 'menu', 'orders', 'shop', 'discounts', 'staff', 'subscription']);
  });

  it('has a non-empty label for every area', () => {
    for (const a of AREA_FILTERS) expect(AREA_LABELS[a].length).toBeGreaterThan(0);
    expect(AREA_LABELS.all).toBe('All types');
  });
});
