import { usePageTitle } from '../features/layout/usePageTitle';
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  useGetShopSubscriptionQuery,
  useOverrideShopSubscriptionMutation,
  useSetLimitOverrideMutation,
  useClearLimitOverrideMutation,
  useGetPlansQuery,
} from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import { formatDate, formatDateTime } from '../utils/date';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import {
  LIMIT_KEYS,
  buildLimitOverrideBody,
  endOfDayIso,
  limitKeyLabel,
  limitLabel,
  limitOverrideError,
  planOverrideError,
  type LimitKey,
} from './subscription-override';
import { ShopLoadErrorState } from '../components/ShopLoadErrorState';
import { useShopName } from './shop-name';
import { WriteOnly } from '../auth/WriteOnly';

const STATUS_COLORS: Record<string, string> = {
  free: 'bg-gray-100 text-gray-600',
  active: 'bg-green-100 text-green-700',
  past_due: 'bg-yellow-100 text-yellow-700',
  canceled: 'bg-orange-100 text-orange-700',
  expired: 'bg-red-100 text-red-600',
};

const STATUS_LABELS: Record<string, string> = {
  free: 'Free plan',
  active: 'Active subscription',
  past_due: 'Payment past due',
  canceled: 'Canceled',
  expired: 'Expired',
};

const PLAN_SOURCE_PHRASES: Record<string, string> = {
  default: "this is the plan's default",
  billing: 'this is from their paid subscription',
  superadmin_override: 'this was manually overridden',
};

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function ShopSubscriptionPageInner() {
  const { shopId } = useParams<{ shopId: string }>();
  const navigate = useNavigate();
  const shopName = useShopName(shopId);
  const { data, isLoading, isError, error, isFetching } = useGetShopSubscriptionQuery({ shopId: shopId! });
  // The override picker lists every plan an operator may assign, hidden ones included.
  const { data: plansData } = useGetPlansQuery({ includeHidden: true });
  const [override, { isLoading: isOverriding }] = useOverrideShopSubscriptionMutation();

  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [reason, setReason] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [overrideError, setOverrideError] = useState<string | null>(null);
  // Same as the limit buttons: the card changes only after the refetch lands.
  const [overrideSuccess, setOverrideSuccess] = useState(false);
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [showLimitForm, setShowLimitForm] = useState(false);
  const [confirmOverride, setConfirmOverride] = useState(false);
  const [confirmLimit, setConfirmLimit] = useState(false);
  // Earliest selectable expiry: today (local-agnostic ISO date), computed once per render.
  const todayIsoDate = new Date().toISOString().slice(0, 10);
  const applyingOverride = isOverriding || (overrideSuccess && isFetching);

  const [setLimitOverride, { isLoading: isSettingLimit }] = useSetLimitOverrideMutation();
  const [clearLimitOverride, { isLoading: isClearingLimit }] = useClearLimitOverrideMutation();
  const [limitKey, setLimitKey] = useState<LimitKey>('ORDERS_PER_MONTH');
  const [limitValue, setLimitValue] = useState('');
  const [limitUnlimited, setLimitUnlimited] = useState(false);
  const [limitReason, setLimitReason] = useState('');
  const [limitExpiresAt, setLimitExpiresAt] = useState('');
  const [limitError, setLimitError] = useState<string | null>(null);
  // The card only changes once the subscription refetch lands (a few seconds after
  // the save itself), so the save counts as in progress until then.
  const [limitDone, setLimitDone] = useState<'set' | 'clear' | null>(null);
  const settingLimit = isSettingLimit || (limitDone === 'set' && isFetching);
  const clearingLimit = isClearingLimit || (limitDone === 'clear' && isFetching);

  function closePlanForm() {
    setShowPlanForm(false);
    setSelectedPlanId('');
    setReason('');
    setExpiresAt('');
    setOverrideError(null);
  }

  function closeLimitForm() {
    setShowLimitForm(false);
    setLimitKey('ORDERS_PER_MONTH');
    setLimitValue('');
    setLimitUnlimited(false);
    setLimitReason('');
    setLimitExpiresAt('');
    setLimitError(null);
  }

  async function handleOverride() {
    setOverrideError(null);
    setOverrideSuccess(false);
    const invalid = planOverrideError(selectedPlanId, reason);
    if (invalid) {
      setOverrideError(invalid);
      return;
    }
    try {
      await override({
        shopId: shopId!,
        overrideShopSubscriptionRequestDto: {
          planId: selectedPlanId,
          overrideReason: reason.trim(),
          overrideExpiresAt: expiresAt ? endOfDayIso(expiresAt) : null,
        },
      }).unwrap();
      setOverrideSuccess(true);
      setReason('');
      setExpiresAt('');
      setSelectedPlanId('');
      setShowPlanForm(false);
    } catch (err) {
      setOverrideError(apiErrorMessage(err, 'Failed to apply override'));
    }
  }

  async function handleSetLimit() {
    setLimitError(null);
    setLimitDone(null);
    const invalid = limitOverrideError(limitValue, limitReason, limitUnlimited);
    if (invalid) {
      setLimitError(invalid);
      return;
    }
    try {
      await setLimitOverride({
        shopId: shopId!,
        setLimitOverrideRequestDto: buildLimitOverrideBody(limitKey, limitValue, limitReason, limitExpiresAt, limitUnlimited),
      }).unwrap();
      setLimitDone('set');
      setLimitValue('');
      setLimitUnlimited(false);
      setLimitReason('');
      setLimitExpiresAt('');
      setShowLimitForm(false);
    } catch (err) {
      setLimitError(apiErrorMessage(err, 'Failed to set limit override'));
    }
  }

  function requestOverride() {
    setOverrideError(null);
    setOverrideSuccess(false);
    const invalid = planOverrideError(selectedPlanId, reason);
    if (invalid) {
      setOverrideError(invalid);
      return;
    }
    setConfirmOverride(true);
  }

  function requestSetLimit() {
    setLimitError(null);
    setLimitDone(null);
    const invalid = limitOverrideError(limitValue, limitReason, limitUnlimited);
    if (invalid) {
      setLimitError(invalid);
      return;
    }
    setConfirmLimit(true);
  }

  async function handleClearLimit() {
    setLimitError(null);
    setLimitDone(null);
    try {
      await clearLimitOverride({ shopId: shopId! }).unwrap();
      setLimitDone('clear');
    } catch (err) {
      setLimitError(apiErrorMessage(err, 'Failed to remove limit override'));
    }
  }

  if (isLoading) return <LoadingScreen title="Loading subscription" subtitle="Fetching current plan and billing status." />;
  const status = typeof (error as { status?: unknown })?.status === 'number' ? (error as { status: number }).status : undefined;
  if (isError || !data) return <ShopLoadErrorState status={status} resource="subscription" />;

  const { subscription, plan, entitlements } = data;
  const plans = plansData?.plans ?? [];
  const inForcePlan = plans.find((p) => p.id === entitlements.planId);
  const limitOverride = subscription.limitOverride ?? null;
  const selectedPlan = plans.find((p) => p.id === selectedPlanId);

  return (
    <div>
      <div className="mb-6">
        <button
          onClick={() => navigate('/shops')}
          className="text-sm text-muted hover:text-accent-strong mb-2 inline-block transition-colors"
        >
          ← All Shops
        </button>
        <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Subscription{shopName ? ` — ${shopName}` : ''}</h1>
      </div>

      <div className="space-y-4">
        {/* One summary: plan, billing and every active override */}
        <div className="rounded-2xl border border-line bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-semibold text-ink break-words min-w-0">{inForcePlan?.name ?? entitlements.planId}</span>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[subscription.status] ?? 'bg-gray-100 text-gray-600'}`}>
              {STATUS_LABELS[subscription.status] ?? subscription.status}
            </span>
            {entitlements.planOverrideExpired && (
              <span className="text-xs font-normal text-red-600">(override expired)</span>
            )}
          </div>
          <p className="text-sm text-gray-600">
            {plan && plan.id !== entitlements.planId ? `Subscribed plan: ${plan.name}. ` : ''}
            {subscription.planSource ? `${capitalize(PLAN_SOURCE_PHRASES[subscription.planSource] ?? subscription.planSource)}.` : ''}
          </p>

          <div className="space-y-2">
            {subscription.billingInterval && (
              <div className="flex justify-between items-center gap-3">
                <span className="text-muted text-sm">Billing Interval</span>
                <span className="text-gray-700 text-sm text-right min-w-0 break-words">{subscription.billingInterval}</span>
              </div>
            )}
            {subscription.currentPeriodEnd && (
              <div className="flex justify-between items-center gap-3">
                <span className="text-muted text-sm">Period End</span>
                <span className="text-gray-700 text-sm text-right min-w-0 break-words">{formatDate(subscription.currentPeriodEnd)}</span>
              </div>
            )}
            {subscription.scheduledChange && (
              <div className="flex justify-between items-center gap-3">
                <span className="text-muted text-sm">Scheduled change</span>
                <span className="text-gray-700 text-sm text-right min-w-0 break-words">
                  {plans.find((p) => p.id === subscription.scheduledChange!.planId)?.name ?? subscription.scheduledChange.planId}
                  {' on '}
                  {formatDate(subscription.scheduledChange.effectiveAt)}
                </span>
              </div>
            )}
            {subscription.paymentFailedAt && (
              <div className="flex justify-between items-center gap-3">
                <span className="text-muted text-sm">Payment failed at</span>
                <span className="text-yellow-700 text-sm text-right min-w-0 break-words">{formatDateTime(subscription.paymentFailedAt)}</span>
              </div>
            )}
            {entitlements.graceEndsAt && (
              <div className="flex justify-between items-center gap-3">
                <span className="text-muted text-sm">Grace ends</span>
                <span className="text-gray-700 text-sm text-right min-w-0 break-words">{formatDateTime(entitlements.graceEndsAt)}</span>
              </div>
            )}
            {entitlements.droppedForNonPayment && (
              <div className="flex justify-between items-center gap-3">
                <span className="text-muted text-sm">Dropped for non-payment</span>
                <span className="text-red-600 text-sm text-right min-w-0 break-words">Yes, on the default plan</span>
              </div>
            )}
            {subscription.billingCustomerId && (
              <div className="flex justify-between items-center gap-3">
                <span className="text-muted text-sm">Billing Customer</span>
                <span className="text-muted font-mono text-xs">{subscription.billingCustomerId.slice(0, 12)}…</span>
              </div>
            )}
          </div>

          {subscription.planSource === 'superadmin_override' && (
            <p className="pt-2 border-t border-line-soft text-sm text-gray-700 break-words">
              Overridden by {subscription.overriddenBy}
              {subscription.overrideReason ? `, ${subscription.overrideReason}` : ''}
              {subscription.overrideExpiresAt ? `, until ${formatDate(subscription.overrideExpiresAt)}` : ''}
            </p>
          )}

          {limitOverride && (
            <div className="pt-2 border-t border-line-soft space-y-1">
              <p className="text-sm text-gray-700 break-words">
                Limits overridden:{' '}
                {limitOverride.limits.map((l) => `${limitKeyLabel(l.key)}: ${limitLabel(l.value)}`).join(', ')}
              </p>
              <p className="text-sm text-muted break-words">
                {limitOverride.reason}
                {' · '}
                {limitOverride.expiresAt ? `until ${formatDateTime(limitOverride.expiresAt)}` : 'until removed'}
              </p>
              {!entitlements.limitOverrideActive && (
                <p className="text-xs text-red-600">This override has expired and is no longer applied.</p>
              )}
              <WriteOnly>
                <button
                  onClick={handleClearLimit}
                  disabled={clearingLimit || settingLimit}
                  className="border border-red-300 text-red-600 px-3 py-1.5 rounded-full text-sm font-medium hover:bg-red-50 disabled:opacity-50 transition-colors"
                >
                  {clearingLimit ? 'Removing…' : 'Remove'}
                </button>
              </WriteOnly>
            </div>
          )}
          {limitError && !showLimitForm && <p className="text-red-500 text-sm">{limitError}</p>}
          {limitDone && !showLimitForm && !settingLimit && !clearingLimit && (
            <p className="text-green-600 text-sm">
              {limitDone === 'set' ? 'Limit override saved.' : 'Limit override removed.'}
            </p>
          )}
          {overrideSuccess && !applyingOverride && !showPlanForm && (
            <p className="text-green-600 text-sm">Override applied successfully.</p>
          )}
        </div>

        <WriteOnly>
          <div className="flex flex-wrap gap-2">
            {!showPlanForm && (
              <button
                onClick={() => setShowPlanForm(true)}
                className="border border-indigo-300 text-indigo-700 px-3 py-1.5 rounded-full text-sm font-medium hover:bg-indigo-50 transition-colors"
              >
                + Override plan
              </button>
            )}
            {!showLimitForm && (
              <button
                onClick={() => setShowLimitForm(true)}
                className="border border-indigo-300 text-indigo-700 px-3 py-1.5 rounded-full text-sm font-medium hover:bg-indigo-50 transition-colors"
              >
                + Override limit
              </button>
            )}
          </div>

          {showPlanForm && (
            <div className="rounded-2xl border border-line bg-white p-5 space-y-4">
              <p className="text-xs font-medium text-muted uppercase tracking-wide">Override plan</p>

              {subscription.status === 'active' && (
                <p className="text-yellow-700 text-xs bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
                  Warning: this shop has an active paid subscription. Overriding will change its plan.
                </p>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="override-plan" className="text-xs font-medium text-muted uppercase tracking-wide">Plan</label>
                <select
                  id="override-plan"
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="">Select a plan…</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.internalKey})</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="override-reason" className="text-xs font-medium text-muted uppercase tracking-wide">Reason (required)</label>
                <input
                  id="override-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Trial extension for partner"
                  className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="override-expires-at" className="text-xs font-medium text-muted uppercase tracking-wide">Expires At (optional)</label>
                <input
                  id="override-expires-at"
                  type="date"
                  value={expiresAt}
                  min={todayIsoDate}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              {overrideError && <p className="text-red-500 text-sm">{overrideError}</p>}
              {overrideSuccess && !applyingOverride && <p className="text-green-600 text-sm">Override applied successfully.</p>}

              <div className="flex gap-2">
                <button
                  onClick={requestOverride}
                  disabled={applyingOverride}
                  className="bg-accent text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-accent-strong disabled:opacity-50 transition-colors"
                >
                  {applyingOverride ? 'Applying…' : 'Apply Override'}
                </button>
                <button
                  onClick={closePlanForm}
                  className="px-4 py-2 text-sm rounded-full border border-line hover:bg-cream"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {showLimitForm && (
            <div className="rounded-2xl border border-line bg-white p-5 space-y-4">
              <p className="text-xs font-medium text-muted uppercase tracking-wide">Override limit</p>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="limit-key" className="text-xs font-medium text-muted uppercase tracking-wide">Limit</label>
                  <select
                    id="limit-key"
                    value={limitKey}
                    onChange={(e) => setLimitKey(e.target.value as LimitKey)}
                    className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
                  >
                    {LIMIT_KEYS.map((k) => (
                      <option key={k} value={k}>{limitKeyLabel(k)}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="limit-value" className="text-xs font-medium text-muted uppercase tracking-wide">Value</label>
                  <input
                    id="limit-value"
                    type="number"
                    min={0}
                    step={1}
                    value={limitUnlimited ? '' : limitValue}
                    disabled={limitUnlimited}
                    onChange={(e) => setLimitValue(e.target.value)}
                    className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent disabled:bg-gray-50 disabled:text-muted"
                  />
                  <label htmlFor="limit-unlimited" className="flex items-center gap-2 text-sm text-gray-600">
                    <input
                      id="limit-unlimited"
                      type="checkbox"
                      checked={limitUnlimited}
                      onChange={(e) => setLimitUnlimited(e.target.checked)}
                    />
                    Unlimited
                  </label>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="limit-reason" className="text-xs font-medium text-muted uppercase tracking-wide">Reason (required)</label>
                  <input
                    id="limit-reason"
                    value={limitReason}
                    onChange={(e) => setLimitReason(e.target.value)}
                    placeholder="e.g. Opening week"
                    className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="limit-expires-at" className="text-xs font-medium text-muted uppercase tracking-wide">Expires At (optional)</label>
                  <input
                    id="limit-expires-at"
                    type="date"
                    value={limitExpiresAt}
                    min={todayIsoDate}
                    onChange={(e) => setLimitExpiresAt(e.target.value)}
                    className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
              </div>

              {limitError && <p className="text-red-500 text-sm">{limitError}</p>}

              <div className="flex gap-2">
                <button
                  onClick={requestSetLimit}
                  disabled={settingLimit || clearingLimit}
                  className="bg-accent text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-accent-strong disabled:opacity-50 transition-colors"
                >
                  {settingLimit ? 'Saving…' : 'Set Limit Override'}
                </button>
                <button
                  onClick={closeLimitForm}
                  className="px-4 py-2 text-sm rounded-full border border-line hover:bg-cream"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </WriteOnly>
      </div>
      {confirmOverride && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setConfirmOverride(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-override-title"
            className="rounded-2xl border border-line bg-white bg-white p-6 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="confirm-override-title" className="text-lg font-semibold text-ink mb-2">
              Apply plan override?
            </h2>
            <dl className="text-sm text-gray-600 mb-4 space-y-1">
              <div>Current plan: {plan?.name ?? subscription.planId} ({subscription.status})</div>
              <div>New plan: {selectedPlan?.name ?? selectedPlanId}</div>
              <div>Reason: {reason.trim()}</div>
              {expiresAt && <div>Expires: {expiresAt}</div>}
            </dl>
            {subscription.status === 'active' && (
              <p className="text-yellow-700 text-xs bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2 mb-4">
                This shop has an active paid subscription.
              </p>
            )}
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setConfirmOverride(false)}
                  className="px-3 py-1.5 text-sm rounded-full border border-line hover:bg-cream"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setConfirmOverride(false);
                    void handleOverride();
                  }}
                  className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong"
                >
                  Confirm
                </button>
              </div>
          </div>
        </div>
      )}

      {confirmLimit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setConfirmLimit(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-limit-title"
            className="rounded-2xl border border-line bg-white bg-white p-6 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="confirm-limit-title" className="text-lg font-semibold text-ink mb-2">
              Set limit override?
            </h2>
            <dl className="text-sm text-gray-600 mb-4 space-y-1">
              <div>Limit: {limitKeyLabel(limitKey)}</div>
              <div>Value: {limitUnlimited ? 'Unlimited' : limitValue}</div>
              <div>Reason: {limitReason.trim()}</div>
              {limitExpiresAt && <div>Expires: {limitExpiresAt}</div>}
            </dl>
            {subscription.status === 'active' && (
              <p className="text-yellow-700 text-xs bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2 mb-4">
                This shop has an active paid subscription.
              </p>
            )}
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setConfirmLimit(false)}
                  className="px-3 py-1.5 text-sm rounded-full border border-line hover:bg-cream"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setConfirmLimit(false);
                    void handleSetLimit();
                  }}
                  className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong"
                >
                  Confirm
                </button>
              </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Remounts the page per shopId. React Router reuses the element when only the route param changes
 * (e.g. a history jump between two shops), and RTK Query keeps returning the previous arg's `data`
 * with `isLoading` false while the new one fetches, so without this the form could show, and
 * save against, the wrong shop.
 */
export function ShopSubscriptionPage() {
  usePageTitle('Subscription');
  const { shopId } = useParams<{ shopId: string }>();
  return <ShopSubscriptionPageInner key={shopId} />;
}

