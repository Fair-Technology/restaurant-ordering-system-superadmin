import { usePageTitle } from '../features/layout/usePageTitle';
import { Modal } from '../components/ui/Modal';
import { useState } from 'react';
import {
  useGetShopByIdQuery,
  useGetShopsQuery,
  useRestoreShopMutation,
  useSetMissedOrdersPauseLimitMutation,
  useSetShopOfflineBySuperadminMutation,
  useUpdateShopMutation,
  type GetShopResultDto,
  type ShopSummaryDto,
} from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import { formatDate } from '../utils/date';
import {
  MISSED_ORDERS_LIMIT_OPTIONS,
  missedOrdersLimitLabel,
  missedOrdersLimitOf,
} from './missed-orders';
import { Store, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { getShopStatus, offlineActionLabel, SUPERADMIN_REASON_MAX, type ShopStatusKind } from './shop-status';
import { ScrollableTableCard } from '../components/ui/ScrollableTableCard';
import { RowActionsMenu, MenuAction, MenuInfo, MenuLink, MenuSeparator } from '../components/ui/RowActionsMenu';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { PAGE_SIZE, buildSuperadminOfflineRequest, countShops, filterShops, pageOf } from './shops-list';
import { useCanWrite } from '../auth/platformAccess';
import { stateFieldFor } from '../features/shops/addressState';

const STATUS_STYLE: Record<ShopStatusKind, string> = {
  online: 'bg-green-100 text-green-700',
  'offline-owner': 'bg-amber-100 text-amber-700',
  'offline-platform': 'bg-red-100 text-red-600',
};

function AddressDialog({
  shop,
  canWrite,
  onClose,
  restoreFocusTo,
}: {
  shop: ShopSummaryDto;
  canWrite: boolean;
  onClose: () => void;
  restoreFocusTo: HTMLElement | null;
}) {
  // The list row has no countryCode; fetch this one shop fresh when the dialog opens.
  const { data, isError } = useGetShopByIdQuery(
    { shopId: shop.id },
    { refetchOnMountOrArgChange: true },
  );
  if (data) return <AddressForm shop={shop} detail={data} canWrite={canWrite} onClose={onClose} restoreFocusTo={restoreFocusTo} />;
  return (
    <Modal
      onClose={onClose}
      restoreFocusTo={restoreFocusTo}
      labelledBy="address-title"
      className="glass-card rounded-2xl border border-line bg-white bg-white p-6 w-full max-w-md"
    >
      <h2 id="address-title" className="text-lg font-semibold text-ink mb-4">
        Address for {shop.name}
      </h2>
      {isError ? (
        <p className="text-sm text-red-500 mb-4">Could not load the address. Please try again.</p>
      ) : (
        <p className="text-sm text-muted mb-4">Loading address...</p>
      )}
      <div className="flex justify-end gap-2">
        <button
          onClick={onClose}
          className="px-3 py-1.5 text-sm rounded-full border border-line hover:bg-cream"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}

function AddressForm({
  shop,
  detail,
  canWrite,
  onClose,
  restoreFocusTo,
}: {
  shop: ShopSummaryDto;
  detail: GetShopResultDto;
  canWrite: boolean;
  onClose: () => void;
  restoreFocusTo: HTMLElement | null;
}) {
  const [street, setStreet] = useState(detail.address?.street ?? '');
  const [postcode, setPostcode] = useState(detail.address?.postcode ?? '');
  const [city, setCity] = useState(detail.address?.city ?? '');
  const [state, setState] = useState(detail.address?.state ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [updateShop, { isLoading: isSaving }] = useUpdateShopMutation();

  const stateField = stateFieldFor(detail.countryCode, state);
  const readOnly = !canWrite;
  const inputClass =
    'mt-1 w-full px-3 py-2 text-sm border border-line rounded-[10px] focus:outline-none focus:ring-2 focus:ring-accent disabled:bg-gray-50 disabled:text-muted';

  const close = () => {
    if (isSaving) return;
    onClose();
  };

  const validate = (): string | null => {
    if (!street.trim()) return 'Street is required.';
    if (!postcode.trim()) return 'Postcode is required.';
    if (!city.trim()) return 'City is required.';
    if (stateField.kind === 'select' && !state.trim()) return 'State / region is required.';
    return null;
  };

  const save = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    try {
      await updateShop({
        shopId: shop.id,
        body: {
          address: {
            street: street.trim(),
            postcode: postcode.trim(),
            city: city.trim(),
            ...(stateField.kind === 'select' ? { state: state.trim() } : {}),
          },
        },
      }).unwrap();
      setSaved(true);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save the address. Please try again.'));
    }
  };

  return (
    <Modal
      onClose={close}
      restoreFocusTo={restoreFocusTo}
      closeDisabled={isSaving}
      labelledBy="address-title"
      className="glass-card rounded-2xl border border-line bg-white bg-white p-6 w-full max-w-md max-h-full overflow-y-auto"
    >
      <h2 id="address-title" className="text-lg font-semibold text-ink mb-4">
        Address for {shop.name}
      </h2>
      <div className="space-y-3 mb-4">
        <label className="block text-sm text-gray-600">
          Street
          <input
            type="text"
            value={street}
            onChange={(e) => {
              setStreet(e.target.value);
              setSaved(false);
            }}
            disabled={readOnly || isSaving}
            className={inputClass}
          />
        </label>
        <label className="block text-sm text-gray-600">
          Postcode
          <input
            type="text"
            value={postcode}
            onChange={(e) => {
              setPostcode(e.target.value);
              setSaved(false);
            }}
            disabled={readOnly || isSaving}
            className={inputClass}
          />
        </label>
        <label className="block text-sm text-gray-600">
          City
          <input
            type="text"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setSaved(false);
            }}
            disabled={readOnly || isSaving}
            className={inputClass}
          />
        </label>
        {stateField.kind === 'select' && (
          <label className="block text-sm text-gray-600">
            State / region
            <select
              value={stateField.value}
              onChange={(e) => {
                setState(e.target.value);
                setSaved(false);
              }}
              disabled={readOnly || isSaving}
              className={inputClass}
            >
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
          <input
            type="text"
            value={detail.address?.country ?? detail.countryCode ?? ''}
            disabled
            readOnly
            className={inputClass}
          />
        </label>
      </div>
      {error && <p className="text-sm text-red-500 mb-4">{error}</p>}
      {saved && <p className="text-sm text-green-700 mb-4">Address saved.</p>}
      <div className="flex justify-end gap-2">
        <button
          onClick={close}
          disabled={isSaving}
          className="px-3 py-1.5 text-sm rounded-full border border-line hover:bg-cream disabled:opacity-50"
        >
          {readOnly || saved ? 'Close' : 'Cancel'}
        </button>
        {!readOnly && (
          <button
            onClick={save}
            disabled={isSaving}
            className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>
        )}
      </div>
    </Modal>
  );
}

export function ShopsPage() {
  usePageTitle('Shops');
  const canWrite = useCanWrite();
  const { data: shops, isLoading, isError } = useGetShopsQuery();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showDeleted, setShowDeleted] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<ShopSummaryDto | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreShop, { isLoading: isRestoring }] = useRestoreShopMutation();

  const [offlineTarget, setOfflineTarget] = useState<ShopSummaryDto | null>(null);
  const [offlineReason, setOfflineReason] = useState('');
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [setSuperadminOffline, { isLoading: isSettingOffline }] =
    useSetShopOfflineBySuperadminMutation();

  const [addressTrigger, setAddressTrigger] = useState<HTMLElement | null>(null);
  const [offlineTrigger, setOfflineTrigger] = useState<HTMLElement | null>(null);
  const [restoreTrigger, setRestoreTrigger] = useState<HTMLElement | null>(null);
  const [limitTrigger, setLimitTrigger] = useState<HTMLElement | null>(null);
  const [limitTarget, setLimitTarget] = useState<ShopSummaryDto | null>(null);
  const [limitValue, setLimitValue] = useState(3);
  const [limitError, setLimitError] = useState<string | null>(null);
  const [setMissedOrdersPauseLimit, { isLoading: isSavingLimit }] =
    useSetMissedOrdersPauseLimitMutation();

  const [addressTarget, setAddressTarget] = useState<ShopSummaryDto | null>(null);

  const { active: activeCount, deleted: deletedCount } = countShops(shops?.shops ?? []);
  const subtitle =
    showDeleted && deletedCount > 0
      ? `${activeCount} shops (${deletedCount} deleted)`
      : `${activeCount} shops total`;
  const filtered = filterShops(shops?.shops ?? [], search, showDeleted);

  const closeRestore = () => {
    if (isRestoring) return;
    setRestoreTarget(null);
    setRestoreError(null);
  };

  const confirmRestore = async () => {
    if (!restoreTarget) return;
    try {
      await restoreShop({ shopId: restoreTarget.id }).unwrap();
      setRestoreTarget(null);
      setRestoreError(null);
    } catch {
      setRestoreError('Could not restore this shop. Please try again.');
    }
  };

  const closeOffline = () => {
    if (isSettingOffline) return;
    setOfflineTarget(null);
    setOfflineReason('');
    setOfflineError(null);
  };

  const confirmOffline = async () => {
    if (!offlineTarget) return;
    const request = buildSuperadminOfflineRequest(offlineTarget, offlineReason);
    const goOffline = request.offline;
    try {
      await setSuperadminOffline({ shopId: request.shopId, body: { offline: request.offline, reason: request.reason } }).unwrap();
      setOfflineTarget(null);
      setOfflineReason('');
      setOfflineError(null);
    } catch {
      setOfflineError(
        goOffline
          ? 'Could not take this shop offline. Please try again.'
          : 'Could not bring this shop back online. Please try again.',
      );
    }
  };

  const openLimit = (shop: ShopSummaryDto, trigger: HTMLElement | null) => {
    setLimitValue(missedOrdersLimitOf(shop));
    setLimitError(null);
    setLimitTarget(shop);
    setLimitTrigger(trigger);
  };

  const closeLimit = () => {
    if (isSavingLimit) return;
    setLimitTarget(null);
    setLimitError(null);
  };

  const confirmLimit = async () => {
    if (!limitTarget) return;
    try {
      await setMissedOrdersPauseLimit({ shopId: limitTarget.id, body: { limit: limitValue } }).unwrap();
      setLimitTarget(null);
      setLimitError(null);
    } catch (err) {
      setLimitError(apiErrorMessage(err, 'Could not save. Please try again.'));
    }
  };

  const { pageItems, totalPages } = pageOf(filtered, page, PAGE_SIZE);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  if (isLoading) {
    return <LoadingScreen title="Loading shops" subtitle="Fetching the latest shop list." />;
  }

  return (
    <div>
      <div className="mb-[18px] flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[13px] text-muted">Restaurants</div>
          <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">All Shops</h1>
          <p className="mt-1 text-sm text-muted">
            {shops ? subtitle : ''}
          </p>
        </div>
        <div className="flex items-center gap-4 flex-wrap w-full sm:w-auto">
        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
          <input
            type="checkbox"
            checked={showDeleted}
            onChange={(e) => {
              setShowDeleted(e.target.checked);
              setPage(1);
            }}
            className="rounded border-gray-300"
          />
          Show deleted
        </label>
        <div className="relative flex-1 sm:flex-none">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <label htmlFor="shops-search" className="sr-only">
            Search shops by name
          </label>
          <input
            id="shops-search"
            type="text"
            placeholder="Search by name..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-9 pr-4 py-2 text-sm border border-line rounded-[10px] bg-white backdrop-blur focus:outline-none focus:ring-2 focus:ring-accent w-full sm:w-56"
          />
        </div>
        </div>
      </div>

      {isError && (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-red-500">
          Failed to load shops. Please try again.
        </div>
      )}

      {!isError && filtered.length === 0 && (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-muted">
          {search ? 'No shops match your search.' : 'No shops found.'}
        </div>
      )}

      {!isError && pageItems.length > 0 && (
        <>
          <div className="hidden sm:block">
          <ScrollableTableCard>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line-soft">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                    Shop
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                    Status
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider ">
                    Created
                  </th>
                  <th className="px-3 py-3 w-12"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pageItems.map((shop) => {
                  const status = getShopStatus(shop);
                  return (
                  <tr
                    key={shop.id}
                    className={`hover:bg-cream transition-colors ${shop.isDeleted ? 'opacity-60' : ''}`}
                  >
                    <td className="px-6 py-2">
                      <div className="flex items-center gap-2">
                        <Store className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                        <div className="flex flex-col min-w-0">
                        <span className="font-medium text-ink">{shop.name}</span>
                        <span className="text-xs text-muted">{shop.slug}</span>
                        </div>
                        {shop.isDeleted && (
                          <span className="text-xs bg-red-100 text-red-600 px-1.5 py-0.5 rounded">
                            {shop.deletedAt ? `Deleted ${formatDate(shop.deletedAt)}` : 'Deleted'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-2">
                      {(() => {
                        return (
                          <div className="flex flex-col items-start gap-1">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span
                                className={`text-xs px-1.5 py-0.5 rounded ${STATUS_STYLE[status.kind]}`}
                              >
                                {status.label}
                              </span>
                              {status.ordersPaused && (
                                <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                                  Orders paused
                                </span>
                              )}
                            </div>
                            {shop.offlineBySuperadmin && shop.offlineBySuperadminReason && (
                              <span className="text-xs text-muted max-w-[16rem] break-words">
                                Reason: {shop.offlineBySuperadminReason}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-2 text-muted whitespace-nowrap">
                      {formatDate(shop.createdAt)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <RowActionsMenu name={shop.name}>
                        <MenuLink to={`/shops/${shop.id}/orders`} aria-label={`Orders for ${shop.name}`}>
                          Orders
                        </MenuLink>
                        <MenuLink to={`/shops/${shop.id}/subscription`} aria-label={`Subscription for ${shop.name}`}>
                          Subscription
                        </MenuLink>
                        <MenuLink to={`/shops/${shop.id}/usage`} aria-label={`Usage for ${shop.name}`}>
                          Usage
                        </MenuLink>
                        <MenuLink
                          to={`/shops/${shop.id}/activity`}
                          state={{ shopName: shop.name }}
                          aria-label={`Activity for ${shop.name}`}
                        >
                          Activity
                        </MenuLink>
                        {!shop.isDeleted && (
                          <>
                            <MenuAction onSelect={(trigger) => {
                              setAddressTrigger(trigger);
                              setAddressTarget(shop);
                            }} aria-label={`Address for ${shop.name}`}>
                              Address
                            </MenuAction>
                            {canWrite ? (
                              <MenuAction
                                onSelect={(trigger) => openLimit(shop, trigger)}
                                aria-label={`${missedOrdersLimitLabel(missedOrdersLimitOf(shop))} for ${shop.name}`}
                              >
                                {missedOrdersLimitLabel(missedOrdersLimitOf(shop))}
                              </MenuAction>
                            ) : (
                              <MenuInfo aria-label={`${missedOrdersLimitLabel(missedOrdersLimitOf(shop))} for ${shop.name}`}>
                                {missedOrdersLimitLabel(missedOrdersLimitOf(shop))}
                              </MenuInfo>
                            )}
                            {canWrite && (
                              <>
                                <MenuSeparator />
                                <MenuAction
                                  onSelect={(trigger) => {
                                    setOfflineTrigger(trigger);
                                    setOfflineTarget(shop);
                                  }}
                                  aria-label={`${offlineActionLabel(shop, status)} for ${shop.name}`}
                                  className={shop.offlineBySuperadmin ? 'text-green-700' : 'text-red-600'}
                                >
                                  {offlineActionLabel(shop, status)}
                                </MenuAction>
                              </>
                            )}
                          </>
                        )}
                        {shop.isDeleted && canWrite && (
                          <>
                            <MenuSeparator />
                            <MenuAction
                              onSelect={(trigger) => {
                                setRestoreTrigger(trigger);
                                setRestoreTarget(shop);
                              }}
                              aria-label={`Restore ${shop.name}`}
                              className="text-green-700"
                            >
                              Restore
                            </MenuAction>
                          </>
                        )}
                      </RowActionsMenu>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </ScrollableTableCard>
          </div>

          <ul className="sm:hidden space-y-3" data-testid="shops-cards">
            {pageItems.map((shop) => {
              const status = getShopStatus(shop);
              return (
                <li
                  key={shop.id}
                  data-testid={`shop-card-${shop.id}`}
                  className={`glass-card rounded-2xl border border-line bg-white divide-y divide-line-soft overflow-hidden ${shop.isDeleted ? 'opacity-60' : ''}`}
                >
                  <div className="p-4 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Store className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                      <span className="font-medium text-ink break-words min-w-0">{shop.name}</span>
                      <span className="text-xs text-muted break-all">{shop.slug}</span>
                      {shop.isDeleted && (
                        <span className="text-xs bg-red-100 text-red-600 px-1.5 py-0.5 rounded">
                          {shop.deletedAt ? `Deleted ${formatDate(shop.deletedAt)}` : 'Deleted'}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col items-start gap-1">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_STYLE[status.kind]}`}>
                          {status.label}
                        </span>
                        {status.ordersPaused && (
                          <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                            Orders paused
                          </span>
                        )}
                      </div>
                      {shop.offlineBySuperadmin && shop.offlineBySuperadminReason && (
                        <span className="text-xs text-muted break-words">
                          Reason: {shop.offlineBySuperadminReason}
                        </span>
                      )}
                    </div>
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 px-4 py-3 text-xs">
                    <dt className="text-muted">Created</dt>
                    <dd className="text-gray-700">{formatDate(shop.createdAt)}</dd>
                  </dl>
                  <div className="flex items-center justify-end px-4 py-1">
                      <RowActionsMenu name={shop.name}>
                        <MenuLink to={`/shops/${shop.id}/orders`} aria-label={`Orders for ${shop.name}`}>
                          Orders
                        </MenuLink>
                        <MenuLink to={`/shops/${shop.id}/subscription`} aria-label={`Subscription for ${shop.name}`}>
                          Subscription
                        </MenuLink>
                        <MenuLink to={`/shops/${shop.id}/usage`} aria-label={`Usage for ${shop.name}`}>
                          Usage
                        </MenuLink>
                        <MenuLink
                          to={`/shops/${shop.id}/activity`}
                          state={{ shopName: shop.name }}
                          aria-label={`Activity for ${shop.name}`}
                        >
                          Activity
                        </MenuLink>
                        {!shop.isDeleted && (
                          <>
                            <MenuAction onSelect={(trigger) => {
                              setAddressTrigger(trigger);
                              setAddressTarget(shop);
                            }} aria-label={`Address for ${shop.name}`}>
                              Address
                            </MenuAction>
                            {canWrite ? (
                              <MenuAction
                                onSelect={(trigger) => openLimit(shop, trigger)}
                                aria-label={`${missedOrdersLimitLabel(missedOrdersLimitOf(shop))} for ${shop.name}`}
                              >
                                {missedOrdersLimitLabel(missedOrdersLimitOf(shop))}
                              </MenuAction>
                            ) : (
                              <MenuInfo aria-label={`${missedOrdersLimitLabel(missedOrdersLimitOf(shop))} for ${shop.name}`}>
                                {missedOrdersLimitLabel(missedOrdersLimitOf(shop))}
                              </MenuInfo>
                            )}
                            {canWrite && (
                              <>
                                <MenuSeparator />
                                <MenuAction
                                  onSelect={(trigger) => {
                                    setOfflineTrigger(trigger);
                                    setOfflineTarget(shop);
                                  }}
                                  aria-label={`${offlineActionLabel(shop, status)} for ${shop.name}`}
                                  className={shop.offlineBySuperadmin ? 'text-green-700' : 'text-red-600'}
                                >
                                  {offlineActionLabel(shop, status)}
                                </MenuAction>
                              </>
                            )}
                          </>
                        )}
                        {shop.isDeleted && canWrite && (
                          <>
                            <MenuSeparator />
                            <MenuAction
                              onSelect={(trigger) => {
                                setRestoreTrigger(trigger);
                                setRestoreTarget(shop);
                              }}
                              aria-label={`Restore ${shop.name}`}
                              className="text-green-700"
                            >
                              Restore
                            </MenuAction>
                          </>
                        )}
                      </RowActionsMenu>
                  </div>
                </li>
              );
            })}
          </ul>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-muted">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-line bg-white hover:bg-cream disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                Prev
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-line bg-white hover:bg-cream disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}

      {restoreTarget && (
        <Modal
          onClose={closeRestore}
          restoreFocusTo={restoreTrigger}
          closeDisabled={isRestoring}
          labelledBy="restore-title"
          className="glass-card rounded-2xl border border-line bg-white bg-white p-6 w-full max-w-md"
        >
          <h2 id="restore-title" className="text-lg font-semibold text-ink mb-2">
            Restore {restoreTarget.name}?
          </h2>
          <p className="text-sm text-gray-600 mb-2">
            The shop becomes visible again to its owner and to diners.
          </p>
          <p className="text-sm text-gray-600 mb-4">
            Billing is not restarted. The owner must subscribe again.
          </p>
          {restoreError && <p className="text-sm text-red-500 mb-4">{restoreError}</p>}
          <div className="flex justify-end gap-2">
            <button
              onClick={closeRestore}
              disabled={isRestoring}
              className="px-3 py-1.5 text-sm rounded-full border border-line hover:bg-cream disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={confirmRestore}
              disabled={isRestoring}
              className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50"
            >
              {isRestoring ? 'Restoring...' : 'Restore shop'}
            </button>
          </div>
        </Modal>
      )}
      {limitTarget && (
        <Modal
          onClose={closeLimit}
          restoreFocusTo={limitTrigger}
          closeDisabled={isSavingLimit}
          labelledBy="limit-title"
          className="glass-card rounded-2xl border border-line bg-white bg-white p-6 w-full max-w-md"
        >
          <h2 id="limit-title" className="text-lg font-semibold text-ink mb-2">
            Auto-pause for {limitTarget.name}
          </h2>
          <p className="text-sm text-gray-600 mb-4">
            Pause the shop automatically after this many orders in a row that nobody accepted in
            time. The pause stays until the restaurant switches ordering back on. The owner is
            emailed.
          </p>
          <select
            value={limitValue}
            onChange={(e) => setLimitValue(Number(e.target.value))}
            disabled={isSavingLimit}
            aria-label="Missed orders before auto-pause"
            className="mb-4 w-full px-3 py-2 text-sm border border-line rounded-[10px] focus:outline-none focus:ring-2 focus:ring-accent"
          >
            {MISSED_ORDERS_LIMIT_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n === 0 ? 'Off' : n}
              </option>
            ))}
          </select>
          {limitError && <p className="text-sm text-red-500 mb-4">{limitError}</p>}
          <div className="flex justify-end gap-2">
            <button
              onClick={closeLimit}
              disabled={isSavingLimit}
              className="px-3 py-1.5 text-sm rounded-full border border-line hover:bg-cream disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={confirmLimit}
              disabled={isSavingLimit}
              className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50"
            >
              {isSavingLimit ? 'Saving...' : 'Save'}
            </button>
          </div>
        </Modal>
      )}
      {addressTarget && (
        <AddressDialog
          key={addressTarget.id}
          shop={addressTarget}
          canWrite={canWrite}
          onClose={() => setAddressTarget(null)}
          restoreFocusTo={addressTrigger}
        />
      )}
      {offlineTarget && (() => {
        const goOffline = !offlineTarget.offlineBySuperadmin;
        const blockOnly = goOffline && getShopStatus(offlineTarget).kind === 'offline-owner';
        return (
          <Modal
            onClose={closeOffline}
          restoreFocusTo={offlineTrigger}
            closeDisabled={isSettingOffline}
            labelledBy="offline-title"
            className="glass-card rounded-2xl border border-line bg-white bg-white p-6 w-full max-w-md"
          >
            <h2 id="offline-title" className="text-lg font-semibold text-ink mb-2">
              {blockOnly
                ? `Block ${offlineTarget.name} from going online?`
                : goOffline
                  ? `Take ${offlineTarget.name} offline?`
                  : `Bring ${offlineTarget.name} back online?`}
            </h2>
            {goOffline ? (
              <>
                <p className="text-sm text-gray-600 mb-2">
                  {blockOnly
                    ? 'The owner has already switched this shop offline. This additionally stops the owner from switching it back on themselves; only you can bring it back online. '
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
              </p>
            )}
            {offlineError && <p className="text-sm text-red-500 mb-4">{offlineError}</p>}
            <div className="flex justify-end gap-2">
              <button
                onClick={closeOffline}
                disabled={isSettingOffline}
                className="px-3 py-1.5 text-sm rounded-full border border-line hover:bg-cream disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmOffline}
                disabled={isSettingOffline}
                className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50"
              >
                {isSettingOffline
                  ? 'Saving...'
                  : blockOnly
                    ? 'Block from going online'
                    : goOffline
                    ? 'Take offline'
                    : 'Bring back online'}
              </button>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}
