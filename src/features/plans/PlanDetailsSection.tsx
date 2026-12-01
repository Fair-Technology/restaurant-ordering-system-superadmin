import { useState } from 'react';
import { WriteFieldset, WriteOnly } from '../../auth/WriteOnly';
import type { PlanLimit } from '../../services/api';
import { limitKeyLabel } from '../../pages/subscription-override';
import type { PlanFormValues } from '../../pages/edit-plan';

const LIMIT_KEYS = ['ORDERS_PER_MONTH', 'STAFF_ACCOUNTS'];

interface Props {
  internalKey: string;
  draft: PlanFormValues;
  onChange: (patch: Partial<PlanFormValues>) => void;
  disabled?: boolean;
}

/** The plan's editable fields. State (draft, dirty, save) lives in PlanPanel so the footer and the leave guard can see it. */
export function PlanDetailsSection({ internalKey, draft, onChange, disabled = false }: Props) {
  const { name, isVisible, sortOrder, limits } = draft;
  const setLimits = (next: PlanLimit[]) => onChange({ limits: next });
  // Last finite value per row, so unticking Unlimited restores what the operator had typed.
  const [remembered, setRemembered] = useState<Record<number, number>>({});
  const setUnlimited = (idx: number, unlimited: boolean) => {
    const current = limits[idx].value;
    if (unlimited) {
      if (current !== -1) setRemembered((r) => ({ ...r, [idx]: current }));
      setLimits(limits.map((l, i) => (i === idx ? { ...l, value: -1 } : l)));
    } else {
      setLimits(limits.map((l, i) => (i === idx ? { ...l, value: remembered[idx] ?? 0 } : l)));
    }
  };
  const removeLimit = (idx: number) => {
    setRemembered((r) => {
      const next: Record<number, number> = {};
      for (const [k, v] of Object.entries(r)) {
        const n = Number(k);
        if (n < idx) next[n] = v;
        else if (n > idx) next[n - 1] = v;
      }
      return next;
    });
    setLimits(limits.filter((_, i) => i !== idx));
  };

  return (
    <div className="glass-card rounded-2xl border border-line bg-white p-6">
      <WriteFieldset className="space-y-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="plan-name" className="text-[13px] font-semibold text-ink">Name</label>
          <input
            id="plan-name"
            value={name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="Plan name"
            disabled={disabled}
            className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-ink">Internal Key (read-only)</span>
          <p className="text-muted font-mono text-sm px-3 py-2 bg-gray-50 rounded-lg border border-line">{internalKey}</p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id="isVisible"
            checked={isVisible}
            onChange={(e) => onChange({ isVisible: e.target.checked })}
            disabled={disabled}
            className="w-4 h-4 accent-accent"
          />
          <label htmlFor="isVisible" className="text-sm text-gray-700">Visible in plan selector</label>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="plan-sort-order" className="text-[13px] font-semibold text-ink">Sort Order</label>
          <input
            id="plan-sort-order"
            type="number"
            value={String(sortOrder)}
            onChange={(e) => onChange({ sortOrder: Number(e.target.value) })}
            disabled={disabled}
            className="border border-line rounded-[10px] px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold text-ink">Limits</p>
            <WriteOnly>
              <button
                type="button"
                onClick={() => setLimits([...limits, { key: LIMIT_KEYS[0], value: 0 }])}
                disabled={disabled}
                className="text-xs text-accent hover:text-accent-strong font-medium transition-colors"
              >
                + Add Limit
              </button>
            </WriteOnly>
          </div>
          {limits.length === 0 && <p className="text-muted text-xs">No limits — plan is unrestricted.</p>}
          {limits.map((limit, idx) => (
            <div key={idx} className="flex flex-wrap sm:flex-nowrap gap-3 items-center">
              <div className="flex gap-3 items-center w-full sm:w-auto sm:flex-1 min-w-0">
              <select
                aria-label={`Limit ${idx + 1} type`}
                value={limit.key}
                onChange={(e) => setLimits(limits.map((l, i) => (i === idx ? { ...l, key: e.target.value } : l)))}
                disabled={disabled}
                className="flex-1 min-w-0 border border-line rounded-[10px] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
              >
                {LIMIT_KEYS.map((k) => (
                  <option key={k} value={k}>{limitKeyLabel(k)}</option>
                ))}
              </select>
              <input
                aria-label={`Limit ${idx + 1} value`}
                type="number"
                value={limit.value === -1 ? (remembered[idx] ?? 0) : limit.value}
                onChange={(e) => setLimits(limits.map((l, i) => (i === idx ? { ...l, value: Number(e.target.value) } : l)))}
                min="0"
                disabled={disabled || limit.value === -1}
                className="w-24 shrink-0 border border-line rounded-[10px] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent disabled:bg-gray-50 disabled:text-muted"
              />
              </div>
              <div className="flex items-center justify-between gap-3 w-full sm:w-auto sm:justify-start">
              <label htmlFor={`limit-${idx}-unlimited`} className="flex items-center gap-2 text-sm text-gray-600">
                <input
                  className="accent-accent"
                  id={`limit-${idx}-unlimited`}
                  aria-label={`Limit ${idx + 1} unlimited`}
                  type="checkbox"
                  checked={limit.value === -1}
                  disabled={disabled}
                  onChange={(e) => setUnlimited(idx, e.target.checked)}
                />
                Unlimited
              </label>
              <WriteOnly>
                <button
                  type="button"
                  aria-label={`Remove limit ${idx + 1}`}
                  onClick={() => removeLimit(idx)}
                  disabled={disabled}
                  className="text-red-700 hover:text-red-700 text-xs font-medium transition-colors"
                >
                  ✕
                </button>
              </WriteOnly>
              </div>
            </div>
          ))}
          {limits.length > 0 && <p className="text-muted text-xs">Tick Unlimited to remove a limit.</p>}
        </div>
      </WriteFieldset>
    </div>
  );
}
