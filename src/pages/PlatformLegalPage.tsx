import { usePageTitle } from '../features/layout/usePageTitle';
import { useState } from 'react';
import { PlatformTermsSection } from './PlatformTermsSection';
import {
  useGetPlatformLegalIdentityQuery,
  useGetPlatformLegalQuery,
  useUpdatePlatformLegalIdentityMutation,
} from '../services/api';
import { ScrollableTableCard } from '../components/ui/ScrollableTableCard';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { formatDateTime } from '../utils/date';
import { completeSalesSiteUrl, toPlatformLegalBody, toPlatformLegalForm, type PlatformLegalFormState } from './platform-legal';
import { WriteOnly, WriteFieldset } from '../auth/WriteOnly';
import { UnsavedBadge } from '../components/ui/UnsavedBadge';
import { UnsavedChangesDialog } from '../components/ui/UnsavedChangesDialog';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';

const inputClass =
  'w-full rounded-lg border border-white/50 bg-white/60 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-400';
const labelClass = 'block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1';

export function PlatformLegalPage() {
  usePageTitle('Legal');
  const { data, isLoading, isError } = useGetPlatformLegalIdentityQuery();
  const { data: publicData } = useGetPlatformLegalQuery();
  const [updateIdentity, { isLoading: isSaving }] = useUpdatePlatformLegalIdentityMutation();

  // Edits live in `draft`; until the first keystroke the form shows what the server sent.
  const [draft, setDraft] = useState<PlatformLegalFormState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [salesSiteUrlError, setSalesSiteUrlError] = useState<string | null>(null);
  const isDirty = draft !== null && !!data && JSON.stringify(draft) !== JSON.stringify(toPlatformLegalForm(data));
  const [termsDirty, setTermsDirty] = useState(false);
  const blocker = useUnsavedGuard(isDirty || termsDirty);

  if (isLoading) {
    return <LoadingScreen title="Loading legal details" subtitle="Fetching the platform operator details." />;
  }
  if (isError || !data) {
    return (
      <div className="glass-card p-12 text-center text-sm text-red-500">Failed to load the platform legal details.</div>
    );
  }

  const form = draft ?? toPlatformLegalForm(data);

  function update(patch: Partial<PlatformLegalFormState>) {
    setSaved(false);
    setDraft({ ...form, ...patch });
  }

  async function handleSave() {
    const completed = completeSalesSiteUrl(form.salesSiteUrl);
    setSalesSiteUrlError(completed.error);
    if (completed.error) return;
    const toSave = completed.value === form.salesSiteUrl ? form : { ...form, salesSiteUrl: completed.value };
    if (toSave !== form) setDraft(toSave);
    setError(null);
    setSaved(false);
    try {
      await updateIdentity({ body: toPlatformLegalBody(toSave) }).unwrap();
      setDraft(null);
      setSaved(true);
    } catch (err) {
      const apiError = (err as { data?: { error?: string } } | undefined)?.data?.error;
      setError(apiError ?? 'Failed to save the platform legal details');
    }
  }

  return (
    <div>
      {blocker.state === 'blocked' && (
        <UnsavedChangesDialog onStay={() => blocker.reset()} onDiscard={() => blocker.proceed()} />
      )}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-indigo-900">Legal</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {data.updatedAt ? `Last changed ${formatDateTime(data.updatedAt)}.` : 'Not filled in yet.'}
        </p>
        <p className="text-sm text-gray-500 mt-1">
          The operator details below appear in every restaurant&apos;s privacy notice. Until they are filled in,
          no restaurant can go live.
        </p>
      </div>

      <div className="glass-card p-6">
      <WriteFieldset className="flex flex-col gap-6">
        <section className="grid gap-4 md:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="platformName">Platform name</label>
            <input
              id="platformName"
              className={inputClass}
              value={form.platformName}
              onChange={(e) => update({ platformName: e.target.value })}
            />
            <p className="text-xs text-gray-400 mt-1">Shown on every storefront as &quot;Ordering by …&quot;.</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="salesSiteUrl">Sales site URL (https, optional)</label>
            <input
              id="salesSiteUrl"
              className={inputClass}
              value={form.salesSiteUrl}
              onChange={(e) => {
                setSalesSiteUrlError(null);
                update({ salesSiteUrl: e.target.value });
              }}
              onBlur={() => {
                const { value, error: urlError } = completeSalesSiteUrl(form.salesSiteUrl);
                setSalesSiteUrlError(urlError);
                if (value !== form.salesSiteUrl) update({ salesSiteUrl: value });
              }}
              placeholder="www.example.com"
            />
            {salesSiteUrlError && <p className="text-red-500 text-xs mt-1">{salesSiteUrlError}</p>}
          </div>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-indigo-900 mb-3">Operator</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="operatorName">Company name</label>
              <input
                id="operatorName"
                className={inputClass}
                value={form.operatorName}
                onChange={(e) => update({ operatorName: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="operatorEmail">Contact email</label>
              <input
                id="operatorEmail"
                type="email"
                className={inputClass}
                value={form.operatorEmail}
                onChange={(e) => update({ operatorEmail: e.target.value })}
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass} htmlFor="operatorAddress">Postal address</label>
              <textarea
                id="operatorAddress"
                rows={3}
                className={inputClass}
                value={form.operatorAddress}
                onChange={(e) => update({ operatorAddress: e.target.value })}
              />
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-indigo-900 mb-3">EU representative</h2>
          <p className="text-xs text-gray-500 mb-3">
            Shown on the platform&apos;s own sub-processors page, not in restaurant privacy notices. A person or a
            company established in the EU.
          </p>
          <label className="flex items-center gap-2 text-sm text-gray-700 mb-3">
            <input
              type="checkbox"
              className="w-4 h-4"
              checked={form.euAppointed}
              onChange={(e) => update({ euAppointed: e.target.checked })}
            />
            Appointed
          </label>
          {form.euAppointed && (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="euName">Name</label>
                <input
                  id="euName"
                  className={inputClass}
                  value={form.euName}
                  onChange={(e) => update({ euName: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="euEmail">Email</label>
                <input
                  id="euEmail"
                  type="email"
                  className={inputClass}
                  value={form.euEmail}
                  onChange={(e) => update({ euEmail: e.target.value })}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass} htmlFor="euAddress">Address</label>
                <textarea
                  id="euAddress"
                  rows={3}
                  className={inputClass}
                  value={form.euAddress}
                  onChange={(e) => update({ euAddress: e.target.value })}
                />
              </div>
            </div>
          )}
        </section>

        <WriteOnly>
          <div className="flex items-center gap-4">
            <button
              onClick={handleSave}
              disabled={isSaving || !isDirty}
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {isSaving ? 'Saving…' : 'Save'}
            </button>
            <UnsavedBadge show={isDirty} />
            {error && <p className="text-red-500 text-sm">{error}</p>}
            {saved && <p className="text-green-600 text-sm">Saved.</p>}
          </div>
        </WriteOnly>
      </WriteFieldset>
      </div>

      {publicData && (
        <div className="glass-card mt-6 overflow-hidden">
          <div className="px-6 py-4 border-b border-white/30 flex items-center gap-3">
            <p className="text-sm text-gray-700">
              Current data processing agreement: <span className="font-medium">{publicData.currentDpaVersion}</span>
            </p>
            {publicData.currentDpaIsDraft && (
              <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-xs font-medium">
                DRAFT – not reviewed by a lawyer
              </span>
            )}
          </div>
          <ul className="sm:hidden divide-y divide-white/20" data-testid="sub-processors-mobile-list">
            {publicData.subProcessors.map((sp) => (
              <li key={sp.id} className="px-4 py-3">
                <p className="text-sm font-medium text-gray-900">{sp.name}</p>
                <p className="text-xs text-gray-500">Purpose: <span className="text-gray-700">{sp.purpose.en}</span></p>
                <p className="text-xs text-gray-500">Location: <span className="text-gray-700">{sp.location.en}</span></p>
              </li>
            ))}
          </ul>
          <div className="hidden sm:block">
          <ScrollableTableCard bare>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/30">
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Sub-processor</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Purpose</th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Location</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/20">
              {publicData.subProcessors.map((sp) => (
                <tr key={sp.id}>
                  <td className="px-6 py-3 font-medium text-gray-900">{sp.name}</td>
                  <td className="px-6 py-3 text-gray-700">{sp.purpose.en}</td>
                  <td className="px-6 py-3 text-gray-700">{sp.location.en}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </ScrollableTableCard>
          </div>
        </div>
      )}

      <PlatformTermsSection onDirtyChange={setTermsDirty} />
    </div>
  );
}
