import { usePageTitle } from '../features/layout/usePageTitle';
import { useState, type KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useGetPlansQuery, useCreatePlanMutation } from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import type { Plan } from '../services/api';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { WriteOnly } from '../auth/WriteOnly';
import { useCanWrite } from '../auth/platformAccess';
import { limitKeyLabel } from './subscription-override';
import { PlanPanel } from '../features/plans/PlanPanel';
import { ErrorCard } from '../components/ui/ErrorCard';
import { parsePlanPanelSection, planPanelPath, type PlanPanelSection } from '../features/plans/planPanelRoute';

export function PlansPage() {
  usePageTitle('Plans');
  const canWrite = useCanWrite();
  // Operators must see hidden plans here so the Visible/Hidden badge is reachable.
  const { data, isLoading, isError, error, isFetching, refetch } = useGetPlansQuery({ includeHidden: true });
  const [createPlan, { isLoading: isCreating }] = useCreatePlanMutation();

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKey, setNewKey] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  // The open plan and section live in the URL, so deep links and back/forward work. The create-form state above
  // belongs to this same route element, so opening and closing the panel never touches it.
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const openPlanId = params.get('plan');
  const openSection = parsePlanPanelSection(params.get('section'));
  const [panelTrigger, setPanelTrigger] = useState<HTMLElement | null>(null);
  const openPanel = (planId: string, trigger: HTMLElement) => {
    setPanelTrigger(trigger);
    navigate(planPanelPath(planId));
  };
  const rowKeyDown = (planId: string) => (e: KeyboardEvent<HTMLElement>) => {
    // Only a key pressed on the row itself; Enter on something inside the row keeps its own meaning.
    if (e.key === 'Enter' && e.target === e.currentTarget) openPanel(planId, e.currentTarget);
  };
  const changeSection = (section: PlanPanelSection) => {
    if (openPlanId) navigate(planPanelPath(openPlanId, section), { replace: true });
  };
  const closePanel = () => navigate('/plans', { replace: true });

  async function handleCreate() {
    if (!newName.trim() || !newKey.trim()) {
      setCreateError('Name and internal key are required');
      return;
    }
    setCreateError(null);
    try {
      await createPlan({
        createPlanRequestDto: { name: newName.trim(), internalKey: newKey.trim() },
      }).unwrap();
      setShowCreate(false);
      setNewName('');
      setNewKey('');
    } catch (err) {
      setCreateError(apiErrorMessage(err, 'Failed to create plan'));
    }
  }

  const plans: Plan[] = data?.plans ?? [];

  if (isLoading) {
    return <LoadingScreen title="Loading plans" subtitle="Fetching plan definitions and pricing settings." />;
  }

  return (
    <div>
      <div className="mb-[18px] flex items-center justify-between gap-4">
        <div>
          <div className="text-[13px] text-muted">Platform</div>
          <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Plans</h1>
          <p className="mt-1 text-sm text-muted">{plans.length} plan{plans.length !== 1 ? 's' : ''}</p>
        </div>
        <WriteOnly>
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="bg-accent text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-accent-strong transition-colors"
          >
            + New Plan
          </button>
        </WriteOnly>
      </div>

      {showCreate && canWrite && (
        <div className="glass-card rounded-2xl border border-line bg-white p-5 mb-4 space-y-4">
          <p className="text-sm font-medium text-gray-700">Create New Plan</p>
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-semibold text-ink">Name</label>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Pro"
              className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-semibold text-ink">Internal Key</label>
            <input
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder="e.g. pro (lowercase, stable)"
              className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          {createError && <p className="text-red-500 text-sm">{createError}</p>}
          <div className="flex gap-3">
            <button
              onClick={handleCreate}
              disabled={isCreating}
              className="bg-accent text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-accent-strong disabled:opacity-50 transition-colors"
            >
              {isCreating ? 'Creating…' : 'Create'}
            </button>
            <button
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-full text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {isError && (
        <ErrorCard resource="plans" error={error} onRetry={() => refetch()} retrying={isFetching} />
      )}

      {!isError && plans.length === 0 && (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-muted">
          No plans yet.{canWrite && ' Create one above.'}
        </div>
      )}

      {!isError && plans.length > 0 && (
        <>
        <div className="hidden sm:block">
        <div className="glass-card rounded-2xl border border-line bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line-soft">
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Name</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Key</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden sm:table-cell">Default</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden sm:table-cell">Visible</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden md:table-cell">Limits</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden md:table-cell">Order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {plans.map((plan) => (
                <tr
                  key={plan.id}
                  tabIndex={0}
                  onClick={(e) => openPanel(plan.id, e.currentTarget)}
                  onKeyDown={rowKeyDown(plan.id)}
                  className="cursor-pointer hover:bg-cream focus-visible:bg-cream focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent transition-colors"
                >
                  <td className="px-4 py-3 font-medium text-ink">{plan.name}</td>
                  <td className="px-4 py-3 text-muted font-mono text-xs">{plan.internalKey}</td>
                  <td className="px-4 py-3 hidden sm:table-cell">
                    {plan.isDefault && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">Default</span>
                    )}
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${plan.isVisible ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-muted'}`}>
                      {plan.isVisible ? 'Visible' : 'Hidden'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted text-xs hidden md:table-cell">
                    {plan.limits.map((l) => `${limitKeyLabel(l.key)}: ${l.value === -1 ? '∞' : l.value}`).join(' · ') || '—'}
                  </td>
                  <td className="px-4 py-3 text-muted hidden md:table-cell">{plan.sortOrder}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>

        <ul className="sm:hidden space-y-3" data-testid="plans-cards">
          {plans.map((plan) => (
            <li
              key={plan.id}
              data-testid={`plan-card-${plan.id}`}
              tabIndex={0}
              onClick={(e) => openPanel(plan.id, e.currentTarget)}
              onKeyDown={rowKeyDown(plan.id)}
              className="glass-card cursor-pointer rounded-2xl border border-line bg-white p-4 space-y-2 overflow-hidden focus-visible:outline-2 focus-visible:outline-accent"
            >
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="font-medium text-ink break-words min-w-0">{plan.name}</span>
                {plan.isDefault && (
                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">Default</span>
                )}
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${plan.isVisible ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-muted'}`}>
                  {plan.isVisible ? 'Visible' : 'Hidden'}
                </span>
              </div>
              <div className="text-muted font-mono text-xs break-all">{plan.internalKey}</div>
              <div className="text-muted text-xs">
                {plan.limits.map((l) => `${limitKeyLabel(l.key)}: ${l.value === -1 ? '∞' : l.value}`).join(' · ') || 'No limits'}
              </div>
            </li>
          ))}
        </ul>
        </>
      )}

      {openPlanId && (
        <PlanPanel
          key={openPlanId}
          planId={openPlanId}
          section={openSection}
          onSectionChange={changeSection}
          onClose={closePanel}
          restoreFocusTo={panelTrigger}
        />
      )}
    </div>
  );
}
