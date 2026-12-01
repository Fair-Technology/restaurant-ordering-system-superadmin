import { useState } from 'react';
import { SidePanel } from '../../components/ui/SidePanel';
import { PanelDiscardSave, PanelSaveStatus, PanelShell, type PanelSection } from '../../components/ui/PanelShell';
import { ConfirmChangesDialog } from '../../components/ui/ConfirmChangesDialog';
import { ErrorCard } from '../../components/ui/ErrorCard';
import { useCanWrite } from '../../auth/platformAccess';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard';
import { useGetPlanPricingQuery, useGetPlanQuery, useUpdatePlanMutation, type Plan, type PlanPricing } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { summarizePlanChanges, type PlanFormValues } from '../../pages/edit-plan';
import { PlanDetailsSection } from './PlanDetailsSection';
import { PlanPricingSection } from './PlanPricingSection';
import { PRICING_CURRENCIES, useCurrencySet } from './pricingCurrencies';
import type { PlanPanelSection } from './planPanelRoute';
import { UnsavedChangesDialog } from '../../components/ui/UnsavedChangesDialog';

const CLOSE_LABEL = 'Close plan panel';
const WIDTH = 'sm:w-[min(760px,92vw)]';

interface PlanPanelProps {
  planId: string;
  section: PlanPanelSection;
  onSectionChange: (section: PlanPanelSection) => void;
  onClose: () => void;
  /** The list row that opened the panel; focus returns to it on close. */
  restoreFocusTo: HTMLElement | null;
}

const formOf = (plan: Plan): PlanFormValues => ({
  name: plan.name,
  isVisible: plan.isVisible,
  sortOrder: plan.sortOrder,
  limits: plan.limits,
});

/**
 * Loads the plan by id (never from the list), then renders the panel. Keyed by plan id so switching plans
 * can never show, or save against, the previous one. `currentData` is undefined while a new id loads.
 */
export function PlanPanel(props: PlanPanelProps) {
  const { planId, onClose, restoreFocusTo } = props;
  const { currentData, isError, error, isFetching, refetch } = useGetPlanQuery({ planId }, { refetchOnMountOrArgChange: true });

  if (!currentData?.plan) {
    const isNotFound = isError && (error as { status?: number } | undefined)?.status === 404;
    return (
      <SidePanel label="Plan" onClose={onClose} restoreFocusTo={restoreFocusTo} widthClassName={WIDTH}>
        <PanelShell title="Plan" onClose={onClose} closeLabel={CLOSE_LABEL} navLabel="Plan sections" sections={[]} activeSection="details" onSectionChange={() => undefined}>
          {isError && isNotFound ? (
            <div role="alert" className="glass-card rounded-2xl border border-line bg-white p-8 text-center">
              <h3 className="text-base font-semibold text-ink">Plan not found</h3>
              <p className="mt-2 text-sm text-red-500">This plan doesn't exist. It may have been removed, or the link is incorrect.</p>
              <div className="mt-4 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-line text-ink text-sm font-medium rounded-full hover:bg-cream transition-colors"
                >
                  ← Plans
                </button>
              </div>
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center gap-3">
              <ErrorCard className="w-full" resource="plan" error={error} onRetry={() => refetch()} retrying={isFetching} />
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-line text-ink text-sm font-medium rounded-full hover:bg-cream transition-colors"
              >
                ← Plans
              </button>
            </div>
          ) : (
            <p className="text-sm text-muted">Loading plan…</p>
          )}
        </PanelShell>
      </SidePanel>
    );
  }
  return <PlanPanelBody key={planId} {...props} plan={currentData.plan} />;
}

function PlanPanelBody({ planId, section, onSectionChange, onClose, restoreFocusTo, plan }: PlanPanelProps & { plan: Plan }) {
  const canWrite = useCanWrite();
  const [updatePlan, { isLoading: isSaving }] = useUpdatePlanMutation();
  const pricingQuery = useGetPlanPricingQuery({ planId });
  const pricing: PlanPricing[] | undefined = Array.isArray(pricingQuery.currentData) ? pricingQuery.currentData : undefined;
  const isFree = plan.isDefault ?? false;

  // ---- Details draft. Each newly loaded copy of the plan (first load, or the refetch after a save) replaces it.
  const [draft, setDraft] = useState<PlanFormValues>(formOf(plan));
  const [syncedPlan, setSyncedPlan] = useState(plan);
  if (plan !== syncedPlan) {
    setSyncedPlan(plan);
    setDraft(formOf(plan));
  }
  const detailsDirty =
    canWrite &&
    (draft.name !== plan.name ||
      draft.isVisible !== plan.isVisible ||
      draft.sortOrder !== plan.sortOrder ||
      JSON.stringify(draft.limits) !== JSON.stringify(plan.limits));
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const discard = () => {
    setDraft(formOf(plan));
    setError(null);
  };
  // Leaving Details (the user confirmed the unsaved-changes warning) throws the edits away.
  const [shownSection, setShownSection] = useState(section);
  if (section !== shownSection) {
    setShownSection(section);
    discard();
    setConfirming(false);
  }

  // ---- Pricing rows report their own dirty / confirming state.
  const [dirtyCurrencies, reportDirty] = useCurrencySet();
  const [confirmingCurrencies, reportConfirming] = useCurrencySet();

  // Close, section switch, other plan and browser back are all URL changes: one guard covers both sections.
  const blocker = useUnsavedGuard(detailsDirty || dirtyCurrencies.size > 0, { includeSearch: true });

  async function save() {
    setError(null);
    try {
      await updatePlan({ planId, updatePlanRequestDto: draft }).unwrap();
      setConfirming(false);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save plan'));
    }
  }

  const configured = pricing?.filter((p) => PRICING_CURRENCIES.includes(p.currency.toUpperCase())).length;
  const pricingStatus = isFree
    ? 'Free'
    : pricing
      ? `${configured} of ${PRICING_CURRENCIES.length} configured`
      : pricingQuery.isError
        ? '—'
        : 'Loading…';
  const sections: PanelSection<PlanPanelSection>[] = [
    { key: 'details', label: 'Details', status: { text: plan.isVisible ? 'Visible' : 'Hidden', tone: plan.isVisible ? 'ok' : 'muted' } },
    { key: 'pricing', label: 'Pricing', status: { text: pricingStatus } },
  ];

  const footerRight =
    canWrite && section === 'details' ? (
      <>
        <PanelSaveStatus dirty={detailsDirty} unsavedText="Unsaved changes" savedText="All changes saved" />
        <PanelDiscardSave
          dirty={detailsDirty}
          isSaving={isSaving}
          onDiscard={discard}
          onSave={() => {
            setError(null);
            setConfirming(true);
          }}
          discardLabel="Discard"
          saveLabel={isSaving ? 'Saving…' : 'Save changes'}
        />
      </>
    ) : undefined;

  return (
    <>
      <SidePanel
        label={`Plan: ${plan.name}`}
        onClose={onClose}
        restoreFocusTo={restoreFocusTo}
        closeDisabled={isSaving || confirming || confirmingCurrencies.size > 0}
        widthClassName={WIDTH}
      >
        <PanelShell
          onClose={onClose}
          closeLabel={CLOSE_LABEL}
          title={plan.name}
          subtitle={plan.internalKey}
          navLabel="Plan sections"
          sections={sections}
          activeSection={section}
          onSectionChange={onSectionChange}
          footerRight={footerRight}
        >
          {section === 'details' && (
            <PlanDetailsSection
              internalKey={plan.internalKey}
              draft={draft}
              onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
              disabled={isSaving}
            />
          )}
          {section === 'pricing' && (
            <PlanPricingSection
              planId={planId}
              planName={plan.name}
              isFree={isFree}
              pricing={pricing}
              isError={pricingQuery.isError}
              onRetry={() => pricingQuery.refetch()}
              isFetching={pricingQuery.isFetching}
              onDirtyChange={reportDirty}
              onConfirmingChange={reportConfirming}
            />
          )}
        </PanelShell>
      </SidePanel>
      {confirming && canWrite && (
        <ConfirmChangesDialog
          title="Save plan changes?"
          changes={summarizePlanChanges(plan, draft)}
          note={`This changes the ${plan.name} plan for every restaurant subscribed to it.`}
          onConfirm={save}
          onCancel={() => {
            setConfirming(false);
            setError(null);
          }}
          confirming={isSaving}
          error={error}
        />
      )}
      {blocker.state === 'blocked' && (
        <UnsavedChangesDialog onStay={() => blocker.reset()} onDiscard={() => blocker.proceed()} />
      )}
    </>
  );
}
