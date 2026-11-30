import { usePageTitle } from '../features/layout/usePageTitle';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useGetPlanPricingQuery, useGetPlanQuery, useSetPlanPricingMutation } from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import type { PlanPricing } from '../services/api';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { formatCents, parseAmountToCents } from '../utils/money';
import { useCanWrite } from '../auth/platformAccess';
import { isPricingDirty, summarizePricingChange } from './plan-pricing';
import { ConfirmChangesDialog } from '../components/ui/ConfirmChangesDialog';
import { UnsavedBadge } from '../components/ui/UnsavedBadge';
import { UnsavedChangesDialog } from '../components/ui/UnsavedChangesDialog';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';

const CURRENCIES = ['EUR', 'AUD', 'USD', 'GBP', 'NZD', 'CAD'];

interface PricingRowProps {
  planId: string;
  currency: string;
  existing: PlanPricing | undefined;
  isFree: boolean;
  planName: string;
  onDirtyChange: (currency: string, dirty: boolean) => void;
}

function PricingRow({ planId, currency, existing, isFree, planName, onDirtyChange }: PricingRowProps) {
  const [monthly, setMonthly] = useState(existing ? formatCents(existing.monthlyAmountCents) : '0.00');
  const [yearly, setYearly] = useState(existing ? formatCents(existing.yearlyAmountCents) : '0.00');
  const [monthlyPriceId, setMonthlyPriceId] = useState(existing?.billingPriceIdMonthly ?? '');
  const [yearlyPriceId, setYearlyPriceId] = useState(existing?.billingPriceIdYearly ?? '');
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirming, setConfirming] = useState(false);

  const canWrite = useCanWrite();
  const [setPricing] = useSetPlanPricingMutation();

  // Sync if existing data loads after mount (adjusted during render, not in an effect).
  const [syncedExisting, setSyncedExisting] = useState(existing);
  if (existing !== syncedExisting) {
    setSyncedExisting(existing);
    if (existing) {
      setMonthly(formatCents(existing.monthlyAmountCents));
      setYearly(formatCents(existing.yearlyAmountCents));
      setMonthlyPriceId(existing.billingPriceIdMonthly ?? '');
      setYearlyPriceId(existing.billingPriceIdYearly ?? '');
    }
  }

  const baseline = {
    monthly: existing ? formatCents(existing.monthlyAmountCents) : '0.00',
    yearly: existing ? formatCents(existing.yearlyAmountCents) : '0.00',
    monthlyPriceId: existing?.billingPriceIdMonthly ?? '',
    yearlyPriceId: existing?.billingPriceIdYearly ?? '',
  };
  const draft = { monthly, yearly, monthlyPriceId, yearlyPriceId };
  const isDirty = isPricingDirty(baseline, draft);

  useEffect(() => {
    onDirtyChange(currency, isDirty);
    return () => onDirtyChange(currency, false);
  }, [currency, isDirty, onDirtyChange]);

  async function handleSave() {
    const monthlyVal = parseAmountToCents(monthly);
    const yearlyVal = parseAmountToCents(yearly);
    if (monthlyVal === null || yearlyVal === null) {
      setStatus('error');
      setErrorMsg('Invalid amount');
      return;
    }
    setStatus('saving');
    setErrorMsg('');
    try {
      await setPricing({
        planId,
        setPlanPricingRequestDto: {
          currency,
          monthlyAmountCents: monthlyVal,
          yearlyAmountCents: yearlyVal,
          billingPriceIdMonthly: monthlyPriceId.trim() || null,
          billingPriceIdYearly: yearlyPriceId.trim() || null,
        },
      }).unwrap();
      setStatus('saved');
      setConfirming(false);
      setExpanded(false);
      setTimeout(() => setStatus('idle'), 2000);
    } catch (err) {
      setStatus('error');
      setErrorMsg(apiErrorMessage(err, 'Failed to save'));
    }
  }

  return (
    <div className="border-b border-line-soft last:border-0">
      {/* Summary row */}
      <div className="flex items-center gap-4 px-4 py-3 hover:bg-cream transition-colors">
        <span className="w-14 font-medium text-ink text-sm">{currency}</span>
        <span className="flex-1 text-sm text-gray-600">
          {isFree ? (
            <span className="text-muted">Free</span>
          ) : !existing ? (
            <span className="text-muted italic">Not configured</span>
          ) : (
            <>
              <span className="font-mono">{formatCents(existing.monthlyAmountCents)}</span>
              <span className="text-muted mx-1">/mo</span>
              {existing.yearlyAmountCents > 0 && (
                <>
                  <span className="font-mono">{formatCents(existing.yearlyAmountCents)}</span>
                  <span className="text-muted mx-1">/yr</span>
                </>
              )}
            </>
          )}
        </span>
        {status === 'saved' && (
          <span className="text-xs text-green-600 font-medium">Saved</span>
        )}
        {!isFree && canWrite && (
          <>
            {expanded && <UnsavedBadge show={isDirty} />}
            <button
              onClick={() => setExpanded((v) => !v)}
              className="text-xs text-accent hover:text-accent-strong font-medium transition-colors"
            >
              {expanded ? 'Cancel' : 'Edit'}
            </button>
          </>
        )}
      </div>

      {/* Expanded edit form */}
      {expanded && canWrite && (
        <div className="px-6 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted uppercase tracking-wide">Monthly Price</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={monthly}
              onChange={(e) => setMonthly(e.target.value)}
              className="border border-line rounded-[10px] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted uppercase tracking-wide">Yearly Price</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={yearly}
              onChange={(e) => setYearly(e.target.value)}
              className="border border-line rounded-[10px] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted uppercase tracking-wide">Stripe Price ID (Monthly)</label>
            <input
              value={monthlyPriceId}
              onChange={(e) => setMonthlyPriceId(e.target.value)}
              placeholder="price_xxx"
              className="border border-line rounded-[10px] px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted uppercase tracking-wide">Stripe Price ID (Yearly)</label>
            <input
              value={yearlyPriceId}
              onChange={(e) => setYearlyPriceId(e.target.value)}
              placeholder="price_xxx"
              className="border border-line rounded-[10px] px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div className="sm:col-span-2 flex gap-3">
            <button
              onClick={() => { setStatus('idle'); setErrorMsg(''); setConfirming(true); }}
              disabled={status === 'saving' || !isDirty}
              className="bg-accent text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-accent-strong disabled:opacity-50 transition-colors"
            >
              {status === 'saving' ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {confirming && canWrite && (
        <ConfirmChangesDialog
          title={`Save ${currency} pricing?`}
          changes={summarizePricingChange(baseline, draft, { currency, hadExisting: !!existing })}
          note={`This changes ${currency} pricing for the ${planName} plan, which applies to every restaurant billed in ${currency} on that plan.`}
          onConfirm={handleSave}
          onCancel={() => { setConfirming(false); setStatus('idle'); setErrorMsg(''); }}
          confirming={status === 'saving'}
          error={status === 'error' ? errorMsg : null}
        />
      )}
    </div>
  );
}

function PlanPricingPageInner() {
  const { planId } = useParams<{ planId: string }>();
  const navigate = useNavigate();
  const { data: planData } = useGetPlanQuery({ planId: planId! });
  const { data: pricingData, isLoading } = useGetPlanPricingQuery({ planId: planId! });

  const pricing: PlanPricing[] = Array.isArray(pricingData) ? pricingData : [];
  const pricingByCurrency = Object.fromEntries(pricing.map((p) => [p.currency.toUpperCase(), p]));
  const isFree = planData?.plan?.isDefault ?? false;

  // Currencies whose row currently has unsaved edits; one page-level leave guard covers them all.
  const [dirtyCurrencies, setDirtyCurrencies] = useState<Set<string>>(new Set());
  const handleDirtyChange = useCallback((currency: string, dirty: boolean) => {
    setDirtyCurrencies((prev) => {
      if (prev.has(currency) === dirty) return prev;
      const next = new Set(prev);
      if (dirty) next.add(currency);
      else next.delete(currency);
      return next;
    });
  }, []);
  const blocker = useUnsavedGuard(dirtyCurrencies.size > 0);

  if (isLoading || !planData) {
    return <LoadingScreen title="Loading pricing" subtitle="Fetching plan details and pricing by currency." />;
  }

  return (
    <div>
      {blocker.state === 'blocked' && (
        <UnsavedChangesDialog onStay={() => blocker.reset()} onDiscard={() => blocker.proceed()} />
      )}
      <div className="mb-6">
        <button
          onClick={() => navigate('/plans')}
          className="text-sm text-muted hover:text-accent-strong mb-2 inline-block transition-colors"
        >
          ← Plans
        </button>
        <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">
          Pricing — {planData?.plan?.name ?? planId}
        </h1>
        <p className="mt-1 text-sm text-muted">
          Set monthly and yearly prices per currency.
          {isFree && ' Free plan pricing is locked at 0.'}
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-white overflow-hidden">
        {CURRENCIES.map((currency) => (
          <PricingRow
            key={currency}
            planId={planId!}
            currency={currency}
            existing={pricingByCurrency[currency]}
            isFree={isFree}
            planName={planData?.plan?.name ?? ''}
            onDirtyChange={handleDirtyChange}
          />
        ))}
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
export function PlanPricingPage() {
  usePageTitle('Plan Pricing');
  const { planId } = useParams<{ planId: string }>();
  return <PlanPricingPageInner key={planId} />;
}

