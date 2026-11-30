import { usePageTitle } from '../features/layout/usePageTitle';
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useGetPlanQuery, useUpdatePlanMutation } from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import type { PlanLimit } from '../services/api';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { WriteOnly, WriteFieldset } from '../auth/WriteOnly';
import { limitKeyLabel } from './subscription-override';
import { summarizePlanChanges } from './edit-plan';
import { ConfirmChangesDialog } from '../components/ui/ConfirmChangesDialog';
import { UnsavedBadge } from '../components/ui/UnsavedBadge';
import { UnsavedChangesDialog } from '../components/ui/UnsavedChangesDialog';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';

const LIMIT_KEYS = ['ORDERS_PER_MONTH', 'STAFF_ACCOUNTS'];

function EditPlanPageInner() {
  const { planId } = useParams<{ planId: string }>();
  const navigate = useNavigate();
  const { data, isLoading, isError, error: loadError, refetch } = useGetPlanQuery({ planId: planId! });
  const [updatePlan, { isLoading: isSaving }] = useUpdatePlanMutation();

  const [name, setName] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);
  const [limits, setLimits] = useState<PlanLimit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Copy each newly loaded plan into the form (adjusted during render, not in an effect).
  const [syncedData, setSyncedData] = useState<typeof data>(undefined);
  if (data !== syncedData) {
    setSyncedData(data);
    if (data?.plan) {
      setName(data.plan.name);
      setIsVisible(data.plan.isVisible);
      setSortOrder(data.plan.sortOrder);
      setLimits(data.plan.limits);
    }
  }

  const plan = data?.plan;
  const isDirty =
    !!plan &&
    (name !== plan.name ||
      isVisible !== plan.isVisible ||
      sortOrder !== plan.sortOrder ||
      JSON.stringify(limits) !== JSON.stringify(plan.limits));
  const blocker = useUnsavedGuard(isDirty);

  function addLimit() {
    setLimits((prev) => [...prev, { key: LIMIT_KEYS[0], value: 0 }]);
  }

  function removeLimit(idx: number) {
    setLimits((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateLimitKey(idx: number, key: string) {
    setLimits((prev) => prev.map((l, i) => (i === idx ? { ...l, key } : l)));
  }

  function updateLimitValue(idx: number, value: number) {
    setLimits((prev) => prev.map((l, i) => (i === idx ? { ...l, value } : l)));
  }

  async function handleSave() {
    setError(null);
    setSaved(false);
    try {
      await updatePlan({
        planId: planId!,
        updatePlanRequestDto: { name, isVisible, sortOrder, limits },
      }).unwrap();
      setSaved(true);
      setConfirming(false);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save plan'));
    }
  }

  if (isLoading) return <LoadingScreen title="Loading plan" subtitle="Fetching plan configuration and limits." />;
  if (isError || !data) {
    const isNotFound = isError && (loadError as { status?: number } | undefined)?.status === 404;
    return (
      <div>
        <div className="mb-6">
          <button
            onClick={() => navigate('/plans')}
            className="text-sm text-muted hover:text-accent-strong mb-2 inline-block transition-colors"
          >
            ← Plans
          </button>
          <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">
            {isNotFound ? 'Plan not found' : 'Failed to load plan'}
          </h1>
        </div>
        <div className="rounded-2xl border border-line bg-white p-12 text-center" role="alert">
          <p className="text-sm text-red-500">
            {isNotFound
              ? "This plan doesn't exist. It may have been removed, or the link is incorrect."
              : 'Something went wrong loading this plan. Please try again.'}
          </p>
          {!isNotFound && (
            <button
              onClick={() => refetch()}
              className="mt-4 px-4 py-2 bg-accent text-white text-sm font-medium rounded-full hover:bg-accent-strong transition-colors"
            >
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      {blocker.state === 'blocked' && (
        <UnsavedChangesDialog onStay={() => blocker.reset()} onDiscard={() => blocker.proceed()} />
      )}
      {confirming && (
        <ConfirmChangesDialog
          title="Save plan changes?"
          changes={summarizePlanChanges(data.plan, { name, isVisible, sortOrder, limits })}
          note={`This changes the ${data.plan.name} plan for every restaurant subscribed to it.`}
          onConfirm={handleSave}
          onCancel={() => { setConfirming(false); setError(null); }}
          confirming={isSaving}
          error={error}
        />
      )}
      <div className="mb-6">
        <button
          onClick={() => navigate('/plans')}
          className="text-sm text-muted hover:text-accent-strong mb-2 inline-block transition-colors"
        >
          ← Plans
        </button>
        <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Edit Plan</h1>
      </div>

      <div className="rounded-2xl border border-line bg-white p-6">
      <WriteFieldset className="space-y-5">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted uppercase tracking-wide">Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Plan name"
            className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted uppercase tracking-wide">Internal Key (read-only)</label>
          <p className="text-muted font-mono text-sm px-3 py-2 bg-gray-50 rounded-lg border border-line">{data.plan.internalKey}</p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id="isVisible"
            checked={isVisible}
            onChange={(e) => setIsVisible(e.target.checked)}
            className="w-4 h-4"
          />
          <label htmlFor="isVisible" className="text-sm text-gray-700">Visible in plan selector</label>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted uppercase tracking-wide">Sort Order</label>
          <input
            type="number"
            value={String(sortOrder)}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted uppercase tracking-wide">Limits</p>
            <WriteOnly>
              <button
                onClick={addLimit}
                className="text-xs text-accent hover:text-accent-strong font-medium transition-colors"
              >
                + Add Limit
              </button>
            </WriteOnly>
          </div>
          {limits.length === 0 && (
            <p className="text-muted text-xs">No limits — plan is unrestricted.</p>
          )}
          {limits.map((limit, idx) => (
            <div key={idx} className="flex gap-3 items-center">
              <select
                value={limit.key}
                onChange={(e) => updateLimitKey(idx, e.target.value)}
                className="flex-1 border border-line rounded-[10px] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
              >
                {LIMIT_KEYS.map((k) => (
                  <option key={k} value={k}>{limitKeyLabel(k)}</option>
                ))}
              </select>
              <input
                type="number"
                value={limit.value}
                onChange={(e) => updateLimitValue(idx, Number(e.target.value))}
                min="-1"
                className="w-24 border border-line rounded-[10px] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
              />
              <WriteOnly>
                <button
                  onClick={() => removeLimit(idx)}
                  className="text-red-500 hover:text-red-700 text-xs font-medium transition-colors"
                >
                  ✕
                </button>
              </WriteOnly>
            </div>
          ))}
          <p className="text-muted text-xs">-1 = unlimited</p>
        </div>

        {saved && <p className="text-green-600 text-sm">Saved successfully.</p>}

        <WriteOnly>
          <div className="flex items-center gap-4">
          <button
            onClick={() => { setError(null); setConfirming(true); }}
            disabled={isSaving || !isDirty}
            className="bg-accent text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-accent-strong disabled:opacity-50 transition-colors"
          >
            {isSaving ? 'Saving…' : 'Save Changes'}
          </button>
          <UnsavedBadge show={isDirty} />
          </div>
        </WriteOnly>
      </WriteFieldset>
      </div>
    </div>
  );
}

/**
 * Remounts the page per planId. React Router reuses the element when only the route param changes
 * (e.g. a history jump between two plans), and RTK Query keeps returning the previous arg's `data`
 * with `isLoading` false while the new one fetches, so without this the form could show, and
 * save against, the wrong plan.
 */
export function EditPlanPage() {
  usePageTitle('Edit Plan');
  const { planId } = useParams<{ planId: string }>();
  return <EditPlanPageInner key={planId} />;
}

