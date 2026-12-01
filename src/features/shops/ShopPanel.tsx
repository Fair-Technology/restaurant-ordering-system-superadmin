import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SidePanel } from '../../components/ui/SidePanel';
import { Modal } from '../../components/ui/Modal';
import { PanelDiscardSave, PanelSaveStatus, PanelShell, panelFocusRing, type PanelSection } from '../../components/ui/PanelShell';
import { ShopLoadErrorState } from '../../components/ShopLoadErrorState';
import { useCanWrite } from '../../auth/platformAccess';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard';
import {
  useGetAuditEntriesQuery,
  useGetOrdersByShopQuery,
  useGetPlansQuery,
  useGetShopByIdQuery,
  useGetShopSubscriptionQuery,
  useGetShopUsageQuery,
  useGetShopsQuery,
  useRestoreShopMutation,
  useSetMissedOrdersPauseLimitMutation,
  useSetShopOfflineBySuperadminMutation,
  useUpdateShopMutation,
  type ShopSummaryDto,
} from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { formatDate, formatDateTime } from '../../utils/date';
import { MISSED_ORDERS_LIMIT_OPTIONS, missedOrdersLimitOf } from '../../pages/missed-orders';
import { STATUS_STYLE, getShopStatus, isLegalOverdueOffline, offlineActionLabel, SUPERADMIN_REASON_MAX } from '../../pages/shop-status';
import { buildSuperadminOfflineRequest } from '../../pages/shops-list';
import { stateFieldFor } from './addressState';
import { ShopSubscriptionSection } from './ShopSubscriptionSection';
import { STATUS_LABELS } from './subscriptionStatus';
import { ShopUsageSection } from './ShopUsageSection';
import { ShopActivitySection } from './ShopActivitySection';
import { ShopOrdersSection } from './ShopOrdersSection';
import { legalPanelStatus } from '../../pages/shop-legal';
import { ShopLegalSection } from './ShopLegalSection';
import { shopPanelPath, type ShopPanelSection } from './shopPanelRoute';
import { UnsavedChangesDialog } from '../../components/ui/UnsavedChangesDialog';

/** What the panel needs of a shop; a list row (no country code) is an acceptable stand-in for the detail. */
type ShopView = Pick<ShopSummaryDto, 'id' | 'slug' | 'name' | 'isDeleted' | 'isPaused' | 'ordersPaused' | 'offlineBySuperadmin' | 'address' | 'createdAt'> & {
  countryCode?: string;
  /** Authoritative legal-overdue takedown flag; only the by-id result has it. */
  offlineLegalOverdue?: boolean;
  /** Present on the by-id result and on list rows; optional so a partial stand-in still type-checks. */
  legalSummary?: ShopSummaryDto['legalSummary'];
  /** List rows carry ownerId; only the by-id result (superadmin) carries the owner's name and email. */
  ownerId?: string | null;
  ownerName?: string | null;
  ownerEmail?: string | null;
};

interface DetailsForm {
  street: string;
  postcode: string;
  city: string;
  state: string;
  /** null when the shop's limit is unknown (the list row is not loaded): the select is hidden and not saved. */
  limit: number | null;
}

const formOf = (shop: ShopView, limit: number | null): DetailsForm => ({
  street: shop.address?.street ?? '',
  postcode: shop.address?.postcode ?? '',
  city: shop.address?.city ?? '',
  state: shop.address?.state ?? '',
  limit,
});

const inputClass =
  'mt-1 w-full px-3 py-2 text-sm border border-line rounded-[10px] bg-white focus:outline-none focus:ring-2 focus:ring-accent disabled:bg-gray-50 disabled:text-muted';

interface ShopPanelProps {
  shopId: string;
  section: ShopPanelSection;
  onSectionChange: (section: ShopPanelSection) => void;
  onClose: () => void;
  /** The list row that opened the panel; focus returns to it on close. */
  restoreFocusTo: HTMLElement | null;
}

/**
 * Loads the shop by id (never from the paginated/filtered list, so a deep link to a shop outside the
 * current page works), then renders the panel. The list row only supplies the auto-pause limit.
 */
export function ShopPanel(props: ShopPanelProps) {
  const { shopId, onClose, restoreFocusTo } = props;
  const { currentData, isError, error } = useGetShopByIdQuery({ shopId }, { refetchOnMountOrArgChange: true });
  const { data: list } = useGetShopsQuery();
  const summary = list?.shops.find((s) => s.id === shopId);
  // A deleted shop may not be readable by id; its list row still shows what the panel needs.
  const shop: ShopView | undefined = currentData ?? (isError ? summary : undefined);

  if (!shop) {
    const status = typeof (error as { status?: unknown })?.status === 'number' ? (error as { status: number }).status : undefined;
    return (
      <SidePanel label="Shop" onClose={onClose} restoreFocusTo={restoreFocusTo}>
        <PanelShell title="Shop" onClose={onClose} closeLabel="Close shop panel" navLabel="Shop sections" sections={[]} activeSection="details" onSectionChange={() => undefined}>
          {isError ? <ShopLoadErrorState status={status} resource="shop" /> : <p className="text-sm text-muted">Loading shop…</p>}
        </PanelShell>
      </SidePanel>
    );
  }
  return <ShopPanelBody key={shopId} {...props} shop={shop} summary={summary} />;
}

function ShopPanelBody({
  shopId, section, onSectionChange, onClose, restoreFocusTo, shop, summary,
}: ShopPanelProps & { shop: ShopView; summary: ShopSummaryDto | undefined }) {
  const canWrite = useCanWrite();
  const { t } = useTranslation('legal');
  const deleted = shop.isDeleted;
  const editable = canWrite && !deleted;
  const status = getShopStatus(shop);

  const [updateShop] = useUpdateShopMutation();
  const [setMissedOrdersPauseLimit] = useSetMissedOrdersPauseLimitMutation();
  const [restoreShop, { isLoading: isRestoring }] = useRestoreShopMutation();
  const [setSuperadminOffline, { isLoading: isSettingOffline }] = useSetShopOfflineBySuperadminMutation();

  // ---- Details form: draft vs. last saved. A refetch replaces the saved copy, and the draft too unless it has edits.
  const serverForm = useMemo(() => formOf(shop, summary ? missedOrdersLimitOf(summary) : null), [shop, summary]);
  const serverKey = JSON.stringify(serverForm);
  const [syncedKey, setSyncedKey] = useState(serverKey);
  const [baseline, setBaseline] = useState(serverForm);
  const [draft, setDraft] = useState(serverForm);
  const dirty = editable && JSON.stringify(draft) !== JSON.stringify(baseline);
  if (serverKey !== syncedKey) {
    setSyncedKey(serverKey);
    setBaseline(serverForm);
    if (JSON.stringify(draft) === JSON.stringify(baseline)) setDraft(serverForm);
  }
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const discard = () => {
    setDraft(baseline);
    setFormError(null);
  };
  // Leaving Details (the user confirmed the unsaved-changes warning) throws the edits away.
  const [shownSection, setShownSection] = useState(section);
  if (section !== shownSection) {
    setShownSection(section);
    discard();
  }

  // Close, section switch, other shop and browser back are all URL changes: one guard covers them.
  const blocker = useUnsavedGuard(dirty, { includeSearch: true });

  const stateField = stateFieldFor(shop.countryCode, draft.state);

  const validate = (): string | null => {
    if (!draft.street.trim()) return 'Street is required.';
    if (!draft.postcode.trim()) return 'Postcode is required.';
    if (!draft.city.trim()) return 'City is required.';
    if (stateField.kind === 'select' && !draft.state.trim()) return 'State / region is required.';
    return null;
  };

  const save = async () => {
    const problem = validate();
    if (problem) {
      setFormError(problem);
      return;
    }
    setFormError(null);
    setIsSaving(true);
    const addressChanged = (['street', 'postcode', 'city', 'state'] as const).some((k) => draft[k] !== baseline[k]);
    const limitChanged = draft.limit !== null && draft.limit !== baseline.limit;
    const saved = { ...baseline };
    let addressError: string | null = null;
    let limitError: string | null = null;
    if (addressChanged) {
      try {
        const street = draft.street.trim();
        const postcode = draft.postcode.trim();
        const city = draft.city.trim();
        await updateShop({
          shopId,
          body: {
            address: { street, postcode, city, ...(stateField.kind === 'select' ? { state: draft.state.trim() } : {}) },
          },
        }).unwrap();
        Object.assign(saved, { street, postcode, city, state: stateField.kind === 'select' ? draft.state.trim() : draft.state });
      } catch (err) {
        addressError = apiErrorMessage(err, 'Could not save the address. Please try again.');
      }
    }
    if (limitChanged) {
      try {
        await setMissedOrdersPauseLimit({ shopId, body: { limit: draft.limit! } }).unwrap();
        saved.limit = draft.limit;
      } catch (err) {
        limitError = apiErrorMessage(err, 'Could not save. Please try again.');
      }
    }
    setBaseline(saved);
    // What did save is the new baseline; what failed stays typed in the form (and dirty) so it can be retried.
    if (addressChanged && !addressError) {
      setDraft((d) => ({ ...d, street: saved.street, postcode: saved.postcode, city: saved.city, state: saved.state }));
    }
    if (addressError && limitError) setFormError(`Address not saved: ${addressError} Auto-pause not saved: ${limitError}`);
    else if (addressError) setFormError(limitChanged ? `Auto-pause saved, but the address was not: ${addressError}` : addressError);
    else if (limitError) setFormError(addressChanged ? `Address saved, but auto-pause was not: ${limitError}` : limitError);
    setIsSaving(false);
  };

  // ---- Offline / restore confirmations (same dialogs and wording as the old row menu).
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [offlineReason, setOfflineReason] = useState('');
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [offlineTrigger, setOfflineTrigger] = useState<HTMLElement | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreTrigger, setRestoreTrigger] = useState<HTMLElement | null>(null);

  const closeOffline = () => {
    if (isSettingOffline) return;
    setOfflineOpen(false);
    setOfflineReason('');
    setOfflineError(null);
  };
  const confirmOffline = async () => {
    const request = buildSuperadminOfflineRequest(shop, offlineReason);
    try {
      await setSuperadminOffline({ shopId: request.shopId, body: { offline: request.offline, reason: request.reason } }).unwrap();
      setOfflineOpen(false);
      setOfflineReason('');
      setOfflineError(null);
    } catch {
      setOfflineError(
        request.offline
          ? 'Could not take this shop offline. Please try again.'
          : 'Could not bring this shop back online. Please try again.',
      );
    }
  };
  const closeRestore = () => {
    if (isRestoring) return;
    setRestoreOpen(false);
    setRestoreError(null);
  };
  const confirmRestore = async () => {
    try {
      await restoreShop({ shopId }).unwrap();
      setRestoreOpen(false);
      setRestoreError(null);
      // A restored shop is an ordinary one again; the panel's job (Restore) is done, so hand back to the list.
      onClose();
    } catch {
      setRestoreError('Could not restore this shop. Please try again.');
    }
  };

  // ---- One-line status under each nav label (the same queries the sections use, so no extra requests).
  const sub = useGetShopSubscriptionQuery({ shopId });
  const plans = useGetPlansQuery({ includeHidden: true });
  const usage = useGetShopUsageQuery({ shopId });
  const audit = useGetAuditEntriesQuery({ shopId, page: 1, pageSize: 20 });
  // Only the total is read here; the section runs its own paged query.
  const orders = useGetOrdersByShopQuery({ shopId, page: 1, pageSize: 1 });

  const subStatus = (() => {
    if (sub.data) {
      const planName = plans.data?.plans.find((p) => p.id === sub.data!.entitlements.planId)?.name ?? sub.data.entitlements.planId;
      return `${planName} · ${STATUS_LABELS[sub.data.subscription.status] ?? sub.data.subscription.status}`;
    }
    return sub.isError ? '—' : 'Loading…';
  })();
  const usageStatus = (() => {
    if (!usage.data) return usage.isError ? '—' : 'Loading…';
    const limit = usage.data.ordersPerMonthLimit;
    const count = usage.data.usage.acceptedOrderCount;
    return limit === null || limit < 0 ? `${count} orders` : `${count} of ${limit} orders`;
  })();
  const lastEntry = audit.data?.entries[0];
  const activityStatus = audit.data ? (lastEntry ? `Last: ${formatDateTime(lastEntry.timestamp)}` : 'No activity yet') : audit.isError ? '—' : 'Loading…';

  const ordersStatus = orders.data ? `${orders.data.total} orders` : orders.isError ? '—' : 'Loading…';

  // The by-id result carries the summary; a list row stands in for it when the shop is not readable by id.
  const legal = legalPanelStatus(shop.legalSummary ?? summary?.legalSummary);
  const legalStatus: PanelSection<ShopPanelSection>['status'] = !legal
    ? { text: '—', tone: 'muted' }
    : legal.kind === 'overdue'
      ? { text: t('panel.overdue', { count: legal.count }), tone: 'warn' }
      : legal.kind === 'due'
        ? { text: t('panel.due', { count: legal.count }), tone: 'warn' }
        : { text: t('panel.upToDate'), tone: 'ok' };

  const sections: PanelSection<ShopPanelSection>[] = [
    { key: 'details', label: 'Details', status: { text: baseline.city.trim() || '—' } },
    { key: 'subscription', label: 'Subscription', status: { text: subStatus } },
    { key: 'usage', label: 'Usage', status: { text: usageStatus } },
    { key: 'activity', label: 'Activity', status: { text: activityStatus } },
    { key: 'orders', label: 'Orders', status: { text: ordersStatus } },
    { key: 'legal', label: 'Legal', status: legalStatus },
  ];

  const offlineLabel = offlineActionLabel(shop, status);
  const footerLeft = !canWrite ? undefined : deleted ? (
    <button
      type="button"
      onClick={(e) => {
        setRestoreTrigger(e.currentTarget);
        setRestoreOpen(true);
      }}
      aria-label={`Restore ${shop.name}`}
      className={`h-10 whitespace-nowrap rounded-full border border-green-300 bg-white px-4 text-sm font-semibold text-green-700 hover:bg-green-50 sm:h-11 sm:px-5 ${panelFocusRing}`}
    >
      Restore
    </button>
  ) : (
    <button
      type="button"
      onClick={(e) => {
        setOfflineTrigger(e.currentTarget);
        setOfflineOpen(true);
      }}
      aria-label={`${offlineLabel} for ${shop.name}`}
      className={`h-10 max-w-full truncate rounded-full border bg-white px-3 text-sm font-semibold sm:h-11 sm:px-5 ${panelFocusRing} ${
        shop.offlineBySuperadmin ? 'border-green-300 text-green-700 hover:bg-green-50' : 'border-red-200 text-red-600 hover:bg-red-50'
      }`}
    >
      {offlineLabel}
    </button>
  );
  const footerRight = editable ? (
    <>
      <PanelSaveStatus dirty={dirty} unsavedText="Unsaved changes" savedText="All changes saved" />
      <PanelDiscardSave
        dirty={dirty}
        isSaving={isSaving}
        onDiscard={discard}
        onSave={() => void save()}
        discardLabel="Discard"
        saveLabel={isSaving ? 'Saving…' : 'Save changes'}
      />
    </>
  ) : undefined;

  const goOffline = !shop.offlineBySuperadmin;
  const blockOnly = goOffline && (status.kind === 'offline-owner' || status.kind === 'offline-legal');
  const legalOverdue = isLegalOverdueOffline(shop);

  return (
    <>
      <SidePanel label={`Shop: ${shop.name}`} onClose={onClose} restoreFocusTo={restoreFocusTo} closeDisabled={isSaving}>
        <PanelShell
          onClose={onClose}
          closeLabel="Close shop panel"
          title={shop.name}
          subtitle={`${shop.slug} · Created ${formatDate(shop.createdAt)}`}
          headerExtra={
            <>
              {deleted ? (
                <span className="rounded px-1.5 py-0.5 text-xs bg-red-100 text-red-600">Deleted</span>
              ) : (
                <span className={`whitespace-nowrap rounded px-2 py-1 text-xs font-medium ${STATUS_STYLE[status.kind]}`}>{status.label}</span>
              )}
            </>
          }
          navLabel="Shop sections"
          sections={sections}
          activeSection={section}
          onSectionChange={onSectionChange}
          footerLeft={footerLeft}
          footerRight={footerRight}
        >
          {section === 'details' && (
            <DetailsSection
              shop={shop}
              ownerId={shop.ownerId ?? summary?.ownerId ?? null}
              draft={draft}
              setDraft={setDraft}
              stateField={stateField}
              readOnly={!editable}
              disabled={isSaving}
              error={formError}
              onSectionChange={onSectionChange}
            />
          )}
          {section === 'subscription' && <ShopSubscriptionSection shopId={shopId} />}
          {section === 'usage' && <ShopUsageSection shopId={shopId} />}
          {section === 'activity' && <ShopActivitySection shopId={shopId} />}
          {section === 'orders' && <ShopOrdersSection shopId={shopId} />}
          {section === 'legal' && <ShopLegalSection summary={shop.legalSummary ?? summary?.legalSummary} isShopCurrentlyOffline={shop.offlineBySuperadmin || shop.offlineLegalOverdue === true} />}
        </PanelShell>
      </SidePanel>

      {restoreOpen && (
        <Modal
          onClose={closeRestore}
          restoreFocusTo={restoreTrigger}
          closeDisabled={isRestoring}
          labelledBy="restore-title"
          className="glass-card rounded-2xl border border-line bg-white p-6 w-full max-w-md"
        >
          <h2 id="restore-title" className="text-lg font-semibold text-ink mb-2">
            Restore {shop.name}?
          </h2>
          <p className="text-sm text-gray-600 mb-2">The shop becomes visible again to its owner and to diners.</p>
          <p className="text-sm text-gray-600 mb-4">Billing is not restarted. The owner must subscribe again.</p>
          {restoreError && <p className="text-sm text-red-500 mb-4">{restoreError}</p>}
          <div className="flex justify-end gap-2">
            <button onClick={closeRestore} disabled={isRestoring} className="px-3 py-1.5 text-sm rounded-full border border-line hover:bg-cream disabled:opacity-50">
              Cancel
            </button>
            <button onClick={confirmRestore} disabled={isRestoring} className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50">
              {isRestoring ? 'Restoring...' : 'Restore shop'}
            </button>
          </div>
        </Modal>
      )}

      {offlineOpen && (
        <Modal
          onClose={closeOffline}
          restoreFocusTo={offlineTrigger}
          closeDisabled={isSettingOffline}
          labelledBy="offline-title"
          className="glass-card rounded-2xl border border-line bg-white p-6 w-full max-w-md"
        >
          <h2 id="offline-title" className="text-lg font-semibold text-ink mb-2">
            {blockOnly
              ? `Block ${shop.name} from going online?`
              : goOffline
                ? `Take ${shop.name} offline?`
                : `Bring ${shop.name} back online?`}
          </h2>
          {goOffline ? (
            <>
              <p className="text-sm text-gray-600 mb-2">
                {blockOnly
                  ? status.kind === 'offline-legal'
                    ? 'This shop is already offline because required legal documents are overdue. This additionally stops it from switching back on even once the owner accepts; only you can remove it. Accepting the documents does not bring the shop back online by itself. '
                    : 'The owner has already switched this shop offline. This additionally stops the owner from switching it back on themselves; only you can bring it back online. '
                  : 'The storefront shows no menu and diners see a popup saying the shop is offline. The owner cannot bring it back online; only you can. '}
                Orders still waiting for the restaurant&apos;s answer are declined and the diners&apos; card reservations released. Accepted orders are not touched.
              </p>
              <label className="block text-sm text-gray-600 mb-4">
                Internal reason (optional)
                <textarea
                  value={offlineReason}
                  onChange={(e) => setOfflineReason(e.target.value)}
                  maxLength={SUPERADMIN_REASON_MAX}
                  rows={3}
                  className="mt-1 w-full px-3 py-2 text-sm border border-line rounded-[10px] focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </label>
            </>
          ) : (
            <p className="text-sm text-gray-600 mb-4">
              This removes the platform offline lock only. If the owner has also switched the
              shop offline themselves, it stays offline until they switch it back on.
              {legalOverdue && ' Documents are also overdue for this shop — it stays offline until those are accepted and the owner switches it back on.'}
            </p>
          )}
          {offlineError && <p className="text-sm text-red-500 mb-4">{offlineError}</p>}
          <div className="flex justify-end gap-2">
            <button onClick={closeOffline} disabled={isSettingOffline} className="px-3 py-1.5 text-sm rounded-full border border-line hover:bg-cream disabled:opacity-50">
              Cancel
            </button>
            <button
              onClick={confirmOffline}
              disabled={isSettingOffline}
              className={`px-3 py-1.5 text-sm rounded-full text-white disabled:opacity-50 ${
                goOffline ? 'bg-red-600 hover:bg-red-700' : 'bg-accent hover:bg-accent-strong'
              }`}
            >
              {isSettingOffline ? 'Saving...' : blockOnly ? 'Block from going online' : goOffline ? 'Take offline' : 'Bring back online'}
            </button>
          </div>
        </Modal>
      )}
      {blocker.state === 'blocked' && (
        <UnsavedChangesDialog onStay={() => blocker.reset()} onDiscard={() => blocker.proceed()} />
      )}
    </>
  );
}

function DetailsSection({
  shop, ownerId, draft, setDraft, stateField, readOnly, disabled, error, onSectionChange,
}: {
  shop: ShopView;
  ownerId: string | null;
  draft: DetailsForm;
  setDraft: (update: (d: DetailsForm) => DetailsForm) => void;
  stateField: ReturnType<typeof stateFieldFor>;
  readOnly: boolean;
  disabled: boolean;
  error: string | null;
  onSectionChange: (section: ShopPanelSection) => void;
}) {
  const off = readOnly || disabled;
  const set = (patch: Partial<DetailsForm>) => setDraft((d) => ({ ...d, ...patch }));
  return (
    <>
      <div className="glass-card rounded-2xl border border-line bg-white p-5 space-y-3">
        <h3 className="text-base font-semibold text-ink">Address</h3>
        <label className="block text-sm text-gray-600">
          Street
          <input type="text" value={draft.street} onChange={(e) => set({ street: e.target.value })} disabled={off} className={inputClass} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm text-gray-600">
            Postcode
            <input type="text" value={draft.postcode} onChange={(e) => set({ postcode: e.target.value })} disabled={off} className={inputClass} />
          </label>
          <label className="block text-sm text-gray-600">
            City
            <input type="text" value={draft.city} onChange={(e) => set({ city: e.target.value })} disabled={off} className={inputClass} />
          </label>
        </div>
        {stateField.kind === 'select' && (
          <label className="block text-sm text-gray-600">
            State / region
            <select value={stateField.value} onChange={(e) => set({ state: e.target.value })} disabled={off} className={inputClass}>
              <option value="">Select…</option>
              {stateField.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="block text-sm text-gray-600">
          Country
          <input type="text" value={shop.address?.country ?? shop.countryCode ?? ''} disabled readOnly className={inputClass} />
        </label>
      </div>

      <div className="glass-card rounded-2xl border border-line bg-white p-5 space-y-3">
        <h3 className="text-base font-semibold text-ink">Owner</h3>
        {ownerId && (shop.ownerName != null || shop.ownerEmail != null) ? (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted">Name</dt>
              <dd className="min-w-0 break-words text-gray-700">{shop.ownerName ?? '—'}</dd>
              <dt className="text-muted">Email</dt>
              <dd className="flex min-w-0 flex-wrap items-center gap-2 text-gray-700">
                <span className="min-w-0 break-all">{shop.ownerEmail ?? '—'}</span>
                {shop.ownerEmail && (
                  <button
                    type="button"
                    onClick={() => void navigator.clipboard.writeText(shop.ownerEmail as string)}
                    aria-label={`Copy owner email ${shop.ownerEmail}`}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium text-muted hover:text-accent-strong ${panelFocusRing}`}
                  >
                    Copy
                  </button>
                )}
              </dd>
            </dl>
            <p className="text-sm">
              <Link to={`/owners?owner=${encodeURIComponent(ownerId)}`} className="text-accent hover:underline">
                Open owner
              </Link>
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">No owner on record.</p>
        )}
      </div>

      {draft.limit !== null && (
        <div className="glass-card rounded-2xl border border-line bg-white p-5 space-y-3">
          <h3 className="text-base font-semibold text-ink">Auto-pause</h3>
          <p className="text-sm text-gray-600">
            Pause the shop automatically after this many orders in a row that nobody accepted in
            time. The pause stays until the restaurant switches ordering back on. The owner is
            emailed.
          </p>
          <select
            value={draft.limit}
            onChange={(e) => set({ limit: Number(e.target.value) })}
            disabled={off}
            aria-label="Missed orders before auto-pause"
            className={inputClass}
          >
            {MISSED_ORDERS_LIMIT_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n === 0 ? 'Off' : n}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-500">
          {error}
        </p>
      )}

      <p>
        <Link
          to={shopPanelPath(shop.id, 'orders')}
          replace
          onClick={(e) => {
            // A tab switch inside the open panel, like the section nav buttons; modified clicks keep link behaviour.
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onSectionChange('orders');
          }}
          className="text-sm text-accent hover:underline"
        >
          View orders
        </Link>
      </p>
    </>
  );
}
