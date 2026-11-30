import { useEffect, useState } from 'react';
import { usePageTitle } from '../features/layout/usePageTitle';
import {
  useGetSystemConfigQuery,
  useLazyPreviewAuditLogRetentionQuery,
  useUpdateSystemConfigMutation,
} from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import { Loader2 } from 'lucide-react';
import { WriteFieldset } from '../auth/WriteOnly';

function OrderEmailsSection() {
  const { data: config } = useGetSystemConfigQuery();
  const [updateSystemConfig, { isLoading: isSaving }] = useUpdateSystemConfigMutation();
  const [confirmingOff, setConfirmingOff] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!success) return;
    const id = setTimeout(() => setSuccess(null), 3000);
    return () => clearTimeout(id);
  }, [success]);

  // Always derived from the server value, so a failed PATCH leaves the switch at its last known-good state.
  const enabled = config?.emailEnabled === true;

  const save = async (next: boolean) => {
    setError(null);
    setSuccess(null);
    try {
      await updateSystemConfig({ updateSystemConfigRequestDto: { emailEnabled: next } }).unwrap();
      setConfirmingOff(false);
      setSuccess(next ? 'Order emails turned on.' : 'Order emails turned off.');
    } catch (err) {
      setConfirmingOff(false);
      setError(apiErrorMessage(err, 'Could not update order emails. Please try again.'));
    }
  };

  const onToggle = () => {
    if (enabled) {
      setError(null);
      setSuccess(null);
      setConfirmingOff(true);
    } else {
      void save(true);
    }
  };

  return (
    <section>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 id="order-emails-label" className="text-sm font-semibold text-ink">
            Order emails
          </h2>
          <div className="flex items-center gap-2">
            {isSaving && (
              <span className="inline-flex items-center gap-1 text-xs text-muted">
                <Loader2 className="w-3 h-3 animate-spin" /> Saving...
              </span>
            )}
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-labelledby="order-emails-label"
              onClick={onToggle}
              disabled={isSaving || config === undefined}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors disabled:opacity-50 ${
                enabled ? 'bg-accent' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  enabled ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>
        <p className="text-sm text-muted mt-2">
          When off, diners and restaurants get no emails: order confirmations, invoices, order-waiting alerts, vouchers
          and warnings.
        </p>
        {confirmingOff && (
          <div role="alert" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
            <p>Turn off order emails? No emails will be sent until you turn this back on.</p>
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => void save(false)}
                disabled={isSaving}
                className="px-3 py-1 rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmingOff(false)}
                disabled={isSaving}
                className="px-3 py-1 rounded-full border border-line hover:bg-cream disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      {config?.emailTransportConfigured === false && (
        <p role="note" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
          Email sending is not configured in this environment, so nothing will be sent even if this switch is on.
        </p>
      )}
      {success && (
        <p role="status" className="text-xs text-green-600 mt-2">
          {success}
        </p>
      )}
      {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
    </section>
  );
}

const MIN_HORIZON_DAYS = 1;
const MAX_HORIZON_DAYS = 6;

function parseHorizonDays(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const n = Number(value);
  return n >= MIN_HORIZON_DAYS && n <= MAX_HORIZON_DAYS ? n : null;
}

function OrderAheadLimitSection() {
  const { data: config } = useGetSystemConfigQuery();
  const [updateSystemConfig, { isLoading: isSaving }] = useUpdateSystemConfigMutation();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!success) return;
    const id = setTimeout(() => setSuccess(null), 3000);
    return () => clearTimeout(id);
  }, [success]);

  const current = config?.scheduleHorizonDays;
  const value = draft ?? (current !== undefined ? String(current) : '');
  const parsed = parseHorizonDays(value);
  const invalid = value !== '' && parsed === null;
  const canSave = parsed !== null && parsed !== current && !isSaving;

  const save = async () => {
    if (parsed === null) return;
    setError(null);
    setSuccess(null);
    try {
      await updateSystemConfig({ updateSystemConfigRequestDto: { scheduleHorizonDays: parsed } }).unwrap();
      setDraft(null);
      setSuccess('Order ahead limit updated.');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save the order ahead limit. Please try again.'));
    }
  };

  return (
    <section>
        <h2 className="text-sm font-semibold text-ink mb-3">Order ahead limit</h2>
        <label htmlFor="order-ahead-limit" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
          Order ahead limit (days)
        </label>
        <div className="flex items-center gap-2">
          <input
            id="order-ahead-limit"
            type="number"
            min={1}
            max={6}
            step={1}
            inputMode="numeric"
            value={value}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
              setSuccess(null);
            }}
            aria-invalid={invalid}
            className="w-24 px-3 py-1.5 text-sm border border-line rounded-[10px] focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <button
            onClick={save}
            disabled={!canSave}
            className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>
          {isSaving && (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Loader2 className="w-3 h-3 animate-spin" /> Saving...
            </span>
          )}
        </div>
        <p className="text-sm text-muted mt-2">
          The furthest day a diner can book a collection or delivery order for. The diner&apos;s card is only held, not
          charged, until the order is due — and card holds generally last about 7 days, so the limit can&apos;t go above
          6 days.
        </p>
        <p className="mt-1 text-sm text-muted">Changing this does not affect orders already booked.</p>
      {invalid && <p className="text-xs text-red-500 mt-1">Enter a whole number from 1 to 6.</p>}
      {success && (
        <p role="status" className="text-xs text-green-600 mt-2">
          {success}
        </p>
      )}
      {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
    </section>
  );
}

const MIN_RETENTION_DAYS = 90;
const UNLIMITED_RETENTION = -1;

function parseRetentionDays(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const n = Number(value);
  return n >= MIN_RETENTION_DAYS ? n : null;
}

function ActivityLogRetentionSection() {
  const { data: config } = useGetSystemConfigQuery();
  const [updateSystemConfig, { isLoading: isUpdating }] = useUpdateSystemConfigMutation();
  const [previewRetention] = useLazyPreviewAuditLogRetentionQuery();
  const [draftUnlimited, setDraftUnlimited] = useState<boolean | null>(null);
  const [draftDays, setDraftDays] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState<{ candidate: number; count: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!success) return;
    const id = setTimeout(() => setSuccess(null), 3000);
    return () => clearTimeout(id);
  }, [success]);

  const current = config?.auditLogRetentionDays;
  const unlimited = draftUnlimited ?? current === UNLIMITED_RETENTION;
  const value = draftDays ?? (current !== undefined && current !== UNLIMITED_RETENTION ? String(current) : '');
  const parsed = parseRetentionDays(value);
  const invalid = !unlimited && value !== '' && parsed === null;
  const candidate = unlimited ? UNLIMITED_RETENTION : parsed;
  const isSaving = checking || isUpdating;
  const canSave = candidate !== null && current !== undefined && candidate !== current && !isSaving && !pending;

  const reset = () => {
    setDraftUnlimited(null);
    setDraftDays(null);
  };

  const commit = async (next: number) => {
    setError(null);
    setSuccess(null);
    try {
      await updateSystemConfig({ updateSystemConfigRequestDto: { auditLogRetentionDays: next } }).unwrap();
      setPending(null);
      reset();
      setSuccess('Activity log retention updated.');
    } catch (err) {
      setPending(null);
      setError(apiErrorMessage(err, 'Could not update activity log retention. Please try again.'));
    }
  };

  const save = async () => {
    if (candidate === null) return;
    setError(null);
    setSuccess(null);
    setPending(null);
    setChecking(true);
    try {
      const preview = await previewRetention({
        days: candidate === UNLIMITED_RETENTION ? 'unlimited' : String(candidate),
      }).unwrap();
      setChecking(false);
      if (preview.wouldDeleteCount > 0) {
        setPending({ candidate, count: preview.wouldDeleteCount });
        return;
      }
      await commit(candidate);
    } catch (err) {
      setChecking(false);
      setPending(null);
      setError(apiErrorMessage(err, 'Could not update activity log retention. Please try again.'));
    }
  };

  const onEdit = () => {
    setError(null);
    setSuccess(null);
    setPending(null);
  };

  return (
    <section>
      <h2 id="activity-log-retention-label" className="text-sm font-semibold text-ink mb-3">
        Activity log retention
      </h2>
      <div role="radiogroup" aria-labelledby="activity-log-retention-label" className="flex flex-col gap-2">
        <label className="inline-flex items-center gap-2 text-sm text-gray-700">
          <input
            type="radio"
            name="activity-log-retention-mode"
            checked={unlimited}
            onChange={() => {
              setDraftUnlimited(true);
              onEdit();
            }}
          />
          Unlimited
        </label>
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-2 text-sm text-gray-700">
            <input
              type="radio"
              name="activity-log-retention-mode"
              checked={!unlimited}
              onChange={() => {
                setDraftUnlimited(false);
                onEdit();
              }}
            />
            Delete after
          </label>
          <input
            id="activity-log-retention-days"
            type="number"
            min={MIN_RETENTION_DAYS}
            step={1}
            inputMode="numeric"
            aria-label="Retention days"
            value={value}
            disabled={unlimited}
            onChange={(e) => {
              setDraftDays(e.target.value);
              onEdit();
            }}
            aria-invalid={invalid}
            className="w-24 px-3 py-1.5 text-sm border border-line rounded-[10px] focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
          />
          <span className="text-sm text-gray-700">days</span>
          <button
            onClick={() => void save()}
            disabled={!canSave}
            className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50"
          >
            Save retention
          </button>
          {isSaving && (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <Loader2 className="w-3 h-3 animate-spin" /> Saving...
            </span>
          )}
        </div>
      </div>
      <p className="text-sm text-muted mt-2">
        How long platform activity log entries are kept before being permanently deleted. Choose Unlimited to never
        delete them, or a number of days (minimum 90).
      </p>
      {invalid && <p className="text-xs text-red-500 mt-1">Enter a whole number of at least 90 days.</p>}
      {pending && (
        <div role="alert" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
          <p>
            Saving this will permanently delete {pending.count.toLocaleString('en-US')} activity log{' '}
            {pending.count === 1 ? 'entry' : 'entries'} older than {pending.candidate} days. This cannot be undone.
          </p>
          <div className="flex gap-2 mt-2">
            <button
              type="button"
              onClick={() => void commit(pending.candidate)}
              disabled={isSaving}
              className="px-3 py-1 rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setPending(null)}
              disabled={isSaving}
              className="px-3 py-1 rounded-full border border-line hover:bg-cream disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {success && (
        <p role="status" className="text-xs text-green-600 mt-2">
          {success}
        </p>
      )}
      {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
    </section>
  );
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function SupportEmailSection() {
  const { data: config } = useGetSystemConfigQuery();
  const [updateSystemConfig, { isLoading: isSaving }] = useUpdateSystemConfigMutation();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!success) return;
    const id = setTimeout(() => setSuccess(null), 3000);
    return () => clearTimeout(id);
  }, [success]);

  const current = config?.supportEmail;
  const value = draft ?? current ?? '';
  const trimmed = value.trim();
  const invalid = trimmed !== '' && !EMAIL_PATTERN.test(trimmed);
  const canSave = current !== undefined && !invalid && trimmed !== current && !isSaving;

  const save = async () => {
    if (invalid) return;
    setError(null);
    setSuccess(null);
    try {
      await updateSystemConfig({ updateSystemConfigRequestDto: { supportEmail: trimmed } }).unwrap();
      setDraft(null);
      setSuccess(trimmed === '' ? 'Support email cleared.' : 'Support email updated.');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save the support email. Please try again.'));
    }
  };

  return (
    <section>
      <h2 className="text-sm font-semibold text-ink mb-3">Support email</h2>
      <label htmlFor="support-email" className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1">
        Support email
      </label>
      <div className="flex items-center gap-2">
        <input
          id="support-email"
          type="email"
          value={value}
          placeholder="support@example.com"
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
            setSuccess(null);
          }}
          aria-invalid={invalid}
          className="w-72 px-3 py-1.5 text-sm border border-line rounded-[10px] focus:outline-none focus:ring-2 focus:ring-accent"
        />
        <button
          onClick={() => void save()}
          disabled={!canSave}
          className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50"
        >
          Save support email
        </button>
        {isSaving && (
          <span className="inline-flex items-center gap-1 text-xs text-muted">
            <Loader2 className="w-3 h-3 animate-spin" /> Saving...
          </span>
        )}
      </div>
      <p className="text-sm text-muted mt-2">
        Shown to restaurant owners and staff as the contact address when their shop is deleted or taken offline, instead
        of a generic &apos;contact support&apos; message. Leave empty to show the generic message.
      </p>
      {invalid && <p className="text-xs text-red-500 mt-1">Enter a valid email address, or leave it empty.</p>}
      {success && (
        <p role="status" className="text-xs text-green-600 mt-2">
          {success}
        </p>
      )}
      {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
    </section>
  );
}

export function SettingsPage() {
  usePageTitle('Settings');
  return (
    <div>
      <div className="mb-[18px]">
        <div className="text-[13px] text-muted">Platform</div>
        <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Settings</h1>
        <p className="mt-1 text-sm text-muted">Platform-wide switches and limits that apply to every restaurant.</p>
      </div>

      <div className="rounded-2xl border border-line bg-white p-6">
        <WriteFieldset className="flex flex-col gap-6">
          <SupportEmailSection />
          <hr className="border-line" />
          <OrderEmailsSection />
          <hr className="border-line" />
          <OrderAheadLimitSection />
          <hr className="border-line" />
          <ActivityLogRetentionSection />
        </WriteFieldset>
      </div>
    </div>
  );
}
