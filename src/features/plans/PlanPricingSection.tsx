import { useEffect, useState } from 'react';
import { useSetPlanPricingMutation, type PlanPricing } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { formatCents, parseAmountToCents } from '../../utils/money';
import { useCanWrite } from '../../auth/platformAccess';
import { isPricingDirty, summarizePricingChange } from '../../pages/plan-pricing';
import { ConfirmChangesDialog } from '../../components/ui/ConfirmChangesDialog';
import { UnsavedBadge } from '../../components/ui/UnsavedBadge';
import { ErrorCard } from '../../components/ui/ErrorCard';
import { PRICING_CURRENCIES } from './pricingCurrencies';

interface PricingRowProps {
  planId: string;
  currency: string;
  existing: PlanPricing | undefined;
  isFree: boolean;
  planName: string;
  /** Saved price under a currency no opened country uses; shown with a "Not offered" note, still editable. */
  notOffered?: boolean;
  onDirtyChange: (currency: string, dirty: boolean) => void;
  /** Reports an open save-confirmation, so the panel does not treat Escape as "close the panel" meanwhile. */
  onConfirmingChange: (currency: string, open: boolean) => void;
}

function PricingRow({ planId, currency, existing, isFree, planName, notOffered = false, onDirtyChange, onConfirmingChange }: PricingRowProps) {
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

  useEffect(() => {
    onConfirmingChange(currency, confirming);
    return () => onConfirmingChange(currency, false);
  }, [currency, confirming, onConfirmingChange]);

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
        {notOffered && <span className="text-xs text-muted italic ml-2 shrink-0">Not offered</span>}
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
          <span className="text-xs text-green-700 font-medium">Saved</span>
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
            <label className="text-[13px] font-semibold text-ink">Monthly Price</label>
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
            <label className="text-[13px] font-semibold text-ink">Yearly Price</label>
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
            <label className="text-[13px] font-semibold text-ink">Stripe Price ID (Monthly)</label>
            <input
              value={monthlyPriceId}
              onChange={(e) => setMonthlyPriceId(e.target.value)}
              placeholder="price_xxx"
              className="border border-line rounded-[10px] px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[13px] font-semibold text-ink">Stripe Price ID (Yearly)</label>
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

interface Props {
  planId: string;
  planName: string;
  isFree: boolean;
  /** undefined while loading (or after an error). */
  pricing: PlanPricing[] | undefined;
  isError: boolean;
  onRetry: () => void;
  /** True while a retry (or any refetch) is in flight; disables the Try again button. */
  isFetching?: boolean;
  onDirtyChange: (currency: string, dirty: boolean) => void;
  onConfirmingChange: (currency: string, open: boolean) => void;
}

/** One expandable row per currency; each row saves itself (with its own confirmation). */
export function PlanPricingSection({ planId, planName, isFree, pricing, isError, onRetry, isFetching = false, onDirtyChange, onConfirmingChange }: Props) {
  if (!pricing) {
    return isError ? (
      <ErrorCard resource="pricing" onRetry={onRetry} retrying={isFetching} />
    ) : (
      <p className="text-sm text-muted">Loading pricing…</p>
    );
  }
  const byCurrency = Object.fromEntries(pricing.map((p) => [p.currency.toUpperCase(), p]));
  const notOfferedCurrencies = Object.keys(byCurrency)
    .filter((c) => !PRICING_CURRENCIES.includes(c))
    .sort();
  const rowProps = { planId, isFree, planName, onDirtyChange, onConfirmingChange };
  return (
    <>
      <p className="text-sm text-muted">
        Set monthly and yearly prices per currency.
        {isFree && ' Free plan pricing is locked at 0.'}
      </p>
      <div className="glass-card rounded-2xl border border-line bg-white overflow-hidden">
        {PRICING_CURRENCIES.map((currency) => (
          <PricingRow key={currency} currency={currency} existing={byCurrency[currency]} {...rowProps} />
        ))}
        {notOfferedCurrencies.map((currency) => (
          <PricingRow key={currency} currency={currency} existing={byCurrency[currency]} notOffered {...rowProps} />
        ))}
      </div>
    </>
  );
}
