import { usePageTitle } from '../features/layout/usePageTitle';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SectionNav } from '../components/layout/SectionNav';
import { LEGAL_SECTIONS, parseSection, type LegalSectionKey } from './legalSections';
import { PlatformTermsSection } from './PlatformTermsSection';
import {
  useGetPlatformLegalIdentityQuery,
  useGetPlatformLegalQuery,
  useUpdatePlatformLegalIdentityMutation,
} from '../services/api';
import { ScrollableTableCard } from '../components/ui/ScrollableTableCard';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { ErrorCard } from '../components/ui/ErrorCard';
import { formatDateTime } from '../utils/date';
import { completeSalesSiteUrl, toPlatformLegalBody, toPlatformLegalForm, type PlatformLegalFormState } from './platform-legal';
import { WriteOnly, WriteFieldset } from '../auth/WriteOnly';
import { UnsavedBadge } from '../components/ui/UnsavedBadge';
import { UnsavedChangesDialog } from '../components/ui/UnsavedChangesDialog';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { inputClass, labelClass } from '../components/layout/pageStyles';
import { PageHeader, Section } from '../components/layout/Page';


function DataProcessingSection() {
  const { data: publicData, isLoading, isError, error, isFetching, refetch } = useGetPlatformLegalQuery();
  if (isLoading) {
    return <div className="rounded-2xl border border-line bg-white p-6 text-sm text-muted">Loading data processing details…</div>;
  }
  if (isError || !publicData) {
    return <ErrorCard resource="the data processing details" error={error} onRetry={() => refetch()} retrying={isFetching} />;
  }
  return (
    <>
      <h2 className="mt-6 text-lg font-semibold text-ink">Data processing agreement (DPA)</h2>
      <div className="glass-card rounded-2xl border border-line bg-white mt-3 overflow-hidden">
        <div className="px-4 py-3 border-b border-line-soft flex items-center gap-3">
          <p className="text-sm text-gray-700">
            Current data processing agreement: <span className="font-medium">{publicData.currentDpaVersion}</span>
          </p>
          {publicData.currentDpaIsDraft && (
            <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-xs font-medium">
              DRAFT – not reviewed by a lawyer
            </span>
          )}
        </div>
        <ul className="sm:hidden divide-y divide-line-soft" data-testid="sub-processors-mobile-list">
          {publicData.subProcessors.map((sp) => (
            <li key={sp.id} className="px-4 py-3">
              <p className="text-sm font-medium text-ink">{sp.name}</p>
              <p className="text-xs text-muted">Purpose: <span className="text-gray-700">{sp.purpose.en}</span></p>
              <p className="text-xs text-muted">Location: <span className="text-gray-700">{sp.location.en}</span></p>
            </li>
          ))}
        </ul>
        <div className="hidden sm:block">
        <ScrollableTableCard bare>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line-soft">
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Sub-processor</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Purpose</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Location</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {publicData.subProcessors.map((sp) => (
              <tr key={sp.id}>
                <td className="px-4 py-3 font-medium text-ink">{sp.name}</td>
                <td className="px-4 py-3 text-gray-700">{sp.purpose.en}</td>
                <td className="px-4 py-3 text-gray-700">{sp.location.en}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </ScrollableTableCard>
        </div>
      </div>
    </>
  );
}

export function PlatformLegalPage() {
  usePageTitle('Legal');
  const { data, isLoading, isError, error: loadError, isFetching, refetch } = useGetPlatformLegalIdentityQuery();
  const [searchParams, setSearchParams] = useSearchParams();
  const section = parseSection(searchParams.get('section'));
  const [pendingSection, setPendingSection] = useState<LegalSectionKey | null>(null);
  const [termsResetKey, setTermsResetKey] = useState(0);
  const [updateIdentity, { isLoading: isSaving }] = useUpdatePlatformLegalIdentityMutation();

  // Edits live in `draft`; until the first keystroke the form shows what the server sent.
  const [draft, setDraft] = useState<PlatformLegalFormState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [salesSiteUrlError, setSalesSiteUrlError] = useState<string | null>(null);
  const isDirty = draft !== null && !!data && JSON.stringify(draft) !== JSON.stringify(toPlatformLegalForm(data));
  const [termsDirty, setTermsDirty] = useState(false);
  const blocker = useUnsavedGuard(isDirty || termsDirty);

  const emptyForm: PlatformLegalFormState = {
    platformName: '', salesSiteUrl: '', operatorName: '', operatorAddress: '', operatorEmail: '',
    euAppointed: false, euName: '', euAddress: '', euEmail: '',
  };
  const form = draft ?? (data ? toPlatformLegalForm(data) : emptyForm);

  const activeDirty = section === 'identity' ? isDirty : section === 'terms' ? termsDirty : false;

  function handleSelect(key: LegalSectionKey) {
    if (key === section) return;
    if (activeDirty) {
      setPendingSection(key);
      return;
    }
    setSearchParams({ section: key }, { replace: true });
  }

  function discardAndSwitch() {
    if (pendingSection === null) return;
    if (section === 'identity') {
      setDraft(null);
      setError(null);
      setSaved(false);
      setSalesSiteUrlError(null);
    } else if (section === 'terms') {
      setTermsResetKey((k) => k + 1);
    }
    setSearchParams({ section: pendingSection }, { replace: true });
    setPendingSection(null);
  }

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
      {pendingSection !== null && (
        <UnsavedChangesDialog onStay={() => setPendingSection(null)} onDiscard={discardAndSwitch} />
      )}
      <PageHeader
        eyebrow="Platform"
        title="Legal"
        description={
          section !== 'identity' ? undefined : (
          <>
            {data && <p>{data.updatedAt ? `Last changed ${formatDateTime(data.updatedAt)}.` : 'Not filled in yet.'}</p>}
            <p className="mt-1">
              The operator details below appear in every restaurant&apos;s privacy notice. Until they are filled in,
              no restaurant can go live.
            </p>
          </>
          )
        }
      />

      <div className="md:flex md:items-start md:gap-8">
        <SectionNav sections={LEGAL_SECTIONS} activeKey={section} onSelect={handleSelect} aria-label="Legal sections" />
        <div className="min-w-0 max-w-[720px] flex-1">
          {section === 'identity' && (
            isLoading ? (
              <LoadingScreen title="Loading legal details" subtitle="Fetching the platform operator details." />
            ) : isError || !data ? (
              <ErrorCard resource="the platform legal details" error={loadError} onRetry={() => refetch()} retrying={isFetching} />
            ) : (
      <WriteFieldset>
        <Section title="Operator" padded>
        <div className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="platformName">Platform name</label>
            <input
              id="platformName"
              className={inputClass}
              value={form.platformName}
              onChange={(e) => update({ platformName: e.target.value })}
            />
            <p className="text-xs text-muted mt-1">Shown on every storefront as &quot;Ordering by …&quot;.</p>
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
        </div>

        <div>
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
        </div>
        </div>
        </Section>

        <Section title="EU representative" padded>
        <div>
          <p className="text-xs text-muted mb-3">
            Shown on the platform&apos;s own sub-processors page, not in restaurant privacy notices. A person or a
            company established in the EU.
          </p>
          <label className="flex items-center gap-2 text-sm text-gray-700 mb-3">
            <input
              type="checkbox"
              className="w-4 h-4 accent-accent"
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
        </div>
        </Section>

        <WriteOnly>
          <div className="flex items-center gap-4">
            <button
              onClick={handleSave}
              disabled={isSaving || !isDirty}
              className="bg-accent text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-accent-strong disabled:opacity-50 transition-colors"
            >
              {isSaving ? 'Saving…' : 'Save'}
            </button>
            <UnsavedBadge show={isDirty} />
            {error && <p className="text-red-500 text-sm">{error}</p>}
            {saved && <p className="text-green-600 text-sm">Saved.</p>}
          </div>
        </WriteOnly>
      </WriteFieldset>
            )
          )}
          {section === 'terms' && <PlatformTermsSection key={termsResetKey} onDirtyChange={setTermsDirty} />}
          {section === 'data' && <DataProcessingSection />}
        </div>
      </div>
    </div>
  );
}
