import { useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { SidePanel } from '../../components/ui/SidePanel';
import { PanelDiscardSave, PanelSaveStatus, PanelShell, panelFocusRing } from '../../components/ui/PanelShell';
import { WriteFieldset } from '../../auth/WriteOnly';
import { useCanWrite } from '../../auth/platformAccess';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard';
import { useGetShopsQuery, useUpdateUserLimitsMutation, type OwnerSummaryDto } from '../../services/api';
import { ErrorCard } from '../../components/ui/ErrorCard';
import { STATUS_STYLE, getShopStatus } from '../../pages/shop-status';
import { LegalBadgePill } from '../shops/LegalBadgePill';
import { shopPanelPath } from '../shops/shopPanelRoute';
import { apiErrorMessage } from '../../utils/apiError';
import { isAtLimit, parsePositiveInt, shopLimitLabel } from '../../pages/owners-limits';
import { UnsavedChangesDialog } from '../../components/ui/UnsavedChangesDialog';

export const AT_LIMIT_BADGE = 'text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded';
const CLOSE_LABEL = 'Close owner panel';

type LimitChoice = 'default' | 'unlimited' | 'custom';
interface LimitForm {
  choice: LimitChoice;
  customValue: string;
}

/** Shops listed before the "Show all" expander. */
const SHOPS_PREVIEW = 10;

const formOf = (owner: OwnerSummaryDto): LimitForm => ({
  choice: owner.maxShops === null ? 'default' : owner.maxShops === -1 ? 'unlimited' : 'custom',
  customValue: owner.maxShops !== null && owner.maxShops > 0 ? String(owner.maxShops) : '',
});

/** What would be saved. A typed custom value only counts while "Custom" is the chosen option. */
const limitKey = (f: LimitForm) => (f.choice === 'custom' ? `custom:${parsePositiveInt(f.customValue) ?? f.customValue}` : f.choice);

/** Shown when `?owner=` names someone the loaded list page does not contain (another page, filtered out, or gone). */
export function OwnerNotFoundPanel({ onClose, restoreFocusTo }: { onClose: () => void; restoreFocusTo: HTMLElement | null }) {
  return (
    <SidePanel label="Owner" onClose={onClose} restoreFocusTo={restoreFocusTo} widthClassName="sm:w-[min(640px,92vw)]">
      <PanelShell title="Owner" onClose={onClose} closeLabel={CLOSE_LABEL} navLabel="Owner sections" sections={[]} activeSection="details" onSectionChange={() => undefined}>
        <p className="text-sm text-muted">
          Owner not found in the current list. They may be on another page or filtered out by the search, or no longer exist.
        </p>
      </PanelShell>
    </SidePanel>
  );
}

interface OwnerPanelProps {
  owner: OwnerSummaryDto;
  globalDefault: number | undefined;
  onClose: () => void;
  /** The list row that opened the panel; focus returns to it on close. */
  restoreFocusTo: HTMLElement | null;
}

/** Right-hand panel for one owner: read-only summary plus the shop-limit editor. Single view, no section nav. */
export function OwnerPanel({ owner, globalDefault, onClose, restoreFocusTo }: OwnerPanelProps) {
  const canWrite = useCanWrite();
  const [updateUserLimits, { isLoading: isSaving }] = useUpdateUserLimitsMutation();
  const navigate = useNavigate();
  // The same cache entry the Shops page uses: the owner's shops come from it via ownerId, no owner-scoped request.
  const { data: shopsList, isError: shopsError, error: shopsErr, isFetching: shopsFetching, refetch: refetchShops } = useGetShopsQuery();
  const ownerShops = shopsList?.shops.filter((s) => s.ownerId === owner.userId) ?? [];
  const activeOwnerShops = ownerShops.filter((s) => !s.isDeleted);
  const deletedOwnerShops = ownerShops.filter((s) => s.isDeleted);
  const [showDeleted, setShowDeleted] = useState(false);
  const shownShops = showDeleted ? ownerShops : activeOwnerShops;
  const [showAllShops, setShowAllShops] = useState(false);
  const visibleShops = showAllShops ? shownShops : shownShops.slice(0, SHOPS_PREVIEW);
  const openShop = (shopId: string) => navigate(shopPanelPath(shopId));
  const shopRowKeyDown = (shopId: string) => (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' && e.target === e.currentTarget) openShop(shopId);
  };

  // Draft vs. last saved. A refetch replaces the saved copy, and the draft too unless it has edits.
  const serverForm = formOf(owner);
  const serverKey = limitKey(serverForm);
  const [syncedKey, setSyncedKey] = useState(serverKey);
  const [baseline, setBaseline] = useState(serverForm);
  const [draft, setDraft] = useState(serverForm);
  const dirty = canWrite && limitKey(draft) !== limitKey(baseline);
  if (serverKey !== syncedKey) {
    setSyncedKey(serverKey);
    setBaseline(serverForm);
    if (limitKey(draft) === limitKey(baseline)) setDraft(serverForm);
  }
  const [error, setError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);

  // Close, another owner and browser back are all URL changes: one guard covers them.
  const blocker = useUnsavedGuard(dirty, { includeSearch: true });

  const { choice, customValue } = draft;
  const customParsed = parsePositiveInt(customValue);
  const customInvalid = choice === 'custom' && customParsed === null;
  const showCustomError = customInvalid && (customValue !== '' || attempted);
  const resolved = choice === 'unlimited' ? Infinity : choice === 'custom' ? customParsed : (globalDefault ?? null);
  const belowCount = resolved !== null && resolved < owner.shopCount;
  const shops = owner.shopCount === 1 ? 'shop' : 'shops';

  const discard = () => {
    setDraft(baseline);
    setError(null);
    setAttempted(false);
  };

  const save = async () => {
    setAttempted(true);
    if (customInvalid) return;
    setError(null);
    const maxShops = choice === 'default' ? null : choice === 'unlimited' ? -1 : customParsed;
    try {
      await updateUserLimits({ userId: owner.userId, updateUserLimitsRequestDto: { maxShops } }).unwrap();
      const saved: LimitForm = { choice, customValue: choice === 'custom' ? String(customParsed) : customValue };
      setBaseline(saved);
      setDraft(saved);
      setAttempted(false);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save the shop limit. Please try again.'));
    }
  };

  const who = owner.name || owner.email || owner.userId;
  const set = (patch: Partial<LimitForm>) => setDraft((d) => ({ ...d, ...patch }));

  const footerRight = canWrite ? (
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

  return (
    <>
      <SidePanel
        label={`Owner: ${who}`}
        onClose={onClose}
        restoreFocusTo={restoreFocusTo}
        closeDisabled={isSaving}
        widthClassName="sm:w-[min(640px,92vw)]"
      >
        <PanelShell
          onClose={onClose}
          closeLabel={CLOSE_LABEL}
          title={who}
          subtitle={owner.email}
          headerExtra={
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(owner.userId)}
              aria-label={`Copy ID for ${who}`}
              className={`rounded-full px-3 py-1.5 text-xs font-medium text-muted hover:text-accent-strong ${panelFocusRing}`}
            >
              Copy ID
            </button>
          }
          navLabel="Owner sections"
          sections={[]}
          activeSection="details"
          onSectionChange={() => undefined}
          footerRight={footerRight}
        >
          <div className="glass-card rounded-2xl border border-line bg-white p-5">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted">Shops</dt>
              <dd className="flex items-center gap-2 text-gray-700">
                {owner.shopCount}
                {isAtLimit(owner) && <span className={AT_LIMIT_BADGE}>At limit</span>}
              </dd>
              <dt className="text-muted">Shop limit</dt>
              <dd className="text-gray-700">{shopLimitLabel(owner)}</dd>
            </dl>
          </div>

          <div className="glass-card rounded-2xl border border-line bg-white p-5 space-y-3">
            <h3 className="text-base font-semibold text-ink">Shop limit</h3>
            <p className="text-sm text-gray-600">
              Global default is currently {globalDefault ?? '…'} {globalDefault === 1 ? 'shop' : 'shops'}. This owner has{' '}
              {owner.shopCount} {shops}.
            </p>
            <WriteFieldset className="space-y-3 text-sm text-gray-700">
              {(
                [
                  ['default', 'Use global default'],
                  ['unlimited', 'Unlimited'],
                  ['custom', 'Custom'],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2">
                  <input
                    className="accent-accent"
                    type="radio"
                    name="limit-choice"
                    checked={choice === value}
                    onChange={() => set({ choice: value })}
                    disabled={isSaving}
                  />
                  {label}
                </label>
              ))}
              {choice === 'custom' && (
                <div>
                  <label htmlFor="custom-limit" className="sr-only">
                    Custom shop limit
                  </label>
                  <input
                    id="custom-limit"
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    value={customValue}
                    onChange={(e) => set({ customValue: e.target.value })}
                    disabled={isSaving}
                    aria-invalid={showCustomError}
                    className="w-full px-3 py-2 text-sm border border-line rounded-[10px] focus:outline-none focus:ring-2 focus:ring-accent disabled:bg-gray-50 disabled:text-muted"
                  />
                  {showCustomError && <p className="text-xs text-red-700 mt-1">Enter a whole number of 1 or more.</p>}
                </div>
              )}
            </WriteFieldset>
            {belowCount && (
              <p className="text-sm text-amber-700">
                This is below the owner&apos;s current {owner.shopCount} {shops}. Existing shops are unaffected; only
                creating new shops is blocked.
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
          </div>
          <div className="glass-card rounded-2xl border border-line bg-white p-5 space-y-3">
            <h3 className="text-base font-semibold text-ink">Owned shops</h3>
            {shopsError && !shopsList ? (
              <ErrorCard resource="shops" error={shopsErr} onRetry={() => void refetchShops()} retrying={shopsFetching} className="!p-6" />
            ) : !shopsList ? (
              <p className="text-sm text-muted">Loading shops…</p>
            ) : ownerShops.length === 0 ? (
              <p className="text-sm text-muted">No shops.</p>
            ) : (
              <>
                {deletedOwnerShops.length > 0 && (
                  <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showDeleted}
                      onChange={(e) => setShowDeleted(e.target.checked)}
                      className="rounded border-gray-300 accent-accent"
                    />
                    Show deleted ({deletedOwnerShops.length})
                  </label>
                )}
                {shownShops.length === 0 ? (
                  <p className="text-sm text-muted">No active shops.</p>
                ) : (
                <ul className="divide-y divide-line-soft">
                  {visibleShops.map((shop) => {
                    const status = getShopStatus(shop);
                    return (
                      <li
                        key={shop.id}
                        tabIndex={0}
                        onClick={() => openShop(shop.id)}
                        onKeyDown={shopRowKeyDown(shop.id)}
                        className="flex cursor-pointer flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-3 gap-y-1 py-2 hover:bg-cream focus-visible:bg-cream focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent transition-colors"
                      >
                        <span className="min-w-0 w-full sm:w-auto sm:flex-1 break-words text-sm font-medium text-ink">{shop.name}</span>
                        <span className="flex flex-wrap items-center gap-1.5">
                          {shop.isDeleted ? (
                            <span className="whitespace-nowrap rounded px-2 py-1 text-xs font-medium bg-gray-100 text-gray-600">Deleted</span>
                          ) : (
                            <>
                              <span className={`whitespace-nowrap rounded px-2 py-1 text-xs font-medium ${STATUS_STYLE[status.kind]}`}>{status.label}</span>
                              <LegalBadgePill summary={shop.legalSummary} />
                            </>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                )}
                {!showAllShops && shownShops.length > SHOPS_PREVIEW && (
                  <button
                    type="button"
                    onClick={() => setShowAllShops(true)}
                    className={`rounded-full px-3 py-1.5 text-sm text-accent hover:underline ${panelFocusRing}`}
                  >
                    Show all ({shownShops.length})
                  </button>
                )}
              </>
            )}
          </div>
        </PanelShell>
      </SidePanel>
      {blocker.state === 'blocked' && (
        <UnsavedChangesDialog onStay={() => blocker.reset()} onDiscard={() => blocker.proceed()} />
      )}
    </>
  );
}
