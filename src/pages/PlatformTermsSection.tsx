import { useEffect, useState } from 'react';
import type { MenuLanguage } from '../services/api';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES } from '../utils/languages';
import {
  useGetPlatformTermsAdminQuery,
  usePublishPlatformTermsMutation,
  useSavePlatformTermsDraftMutation,
} from '../services/api';
import { WriteOnly, WriteFieldset } from '../auth/WriteOnly';
import { UnsavedBadge } from '../components/ui/UnsavedBadge';
import { ErrorCard } from '../components/ui/ErrorCard';
import { ConfirmChangesDialog } from '../components/ui/ConfirmChangesDialog';
import { formatDate, formatDateTime } from '../utils/date';
import { inputClass, labelClass } from '../components/layout/pageStyles';

export const MIN_PUBLISH_CHARS = 50;


const errorText = (err: unknown, fallback: string) =>
  (err as { data?: { error?: string; message?: string } } | undefined)?.data?.error ??
  (err as { data?: { message?: string } } | undefined)?.data?.message ??
  fallback;

/**
 * Platform terms (the terms between the platform and each restaurant): an independent draft (Save draft) and an immutable
 * published version history (Publish). `onDirtyChange` lets the page's single unsaved-changes guard cover it.
 */
export function PlatformTermsSection({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const { data, isLoading, isError, error: loadError, isFetching, refetch } = useGetPlatformTermsAdminQuery();
  const [saveDraft, { isLoading: isSaving }] = useSavePlatformTermsDraftMutation();
  const [publish, { isLoading: isPublishing }] = usePublishPlatformTermsMutation();

  const [lang, setLang] = useState<MenuLanguage>('de');
  const [edit, setEdit] = useState<{ de: string; en: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  const isDirty = edit !== null && !!data && (edit.de !== data.draft.de || edit.en !== data.draft.en);
  useEffect(() => {
    onDirtyChange(isDirty);
    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  if (isLoading) return <div className="glass-card rounded-2xl border border-line bg-white mt-6 p-6 text-sm text-muted">Loading platform terms…</div>;
  if (isError || !data) {
    return <ErrorCard className="mt-6" resource="the platform terms" error={loadError} onRetry={() => refetch()} retrying={isFetching} />;
  }

  const form = edit ?? data.draft;
  const germanLongEnough = form.de.trim().length >= MIN_PUBLISH_CHARS;
  const canPublish = germanLongEnough && !isDirty && !isSaving;

  function update(patch: Partial<{ de: string; en: string }>) {
    setSaved(false);
    setEdit({ ...form, ...patch });
  }

  async function handleSave() {
    setError(null);
    setSaved(false);
    try {
      await saveDraft({ body: { de: form.de, en: form.en } }).unwrap();
      setEdit(null);
      setSaved(true);
    } catch (err) {
      setError(errorText(err, 'Failed to save the draft'));
    }
  }

  async function handlePublish() {
    setPublishError(null);
    try {
      await publish().unwrap();
      setConfirming(false);
      setSaved(false);
    } catch (err) {
      setPublishError(errorText(err, 'Failed to publish the terms'));
    }
  }

  const current = data.current;

  const acceptFrom =
    data.nextAppliesFrom && !Number.isNaN(new Date(data.nextAppliesFrom).getTime())
      ? formatDate(data.nextAppliesFrom)
      : null;
  // First-ever publish blocks immediately; a republish gives already-accepted shops a grace period.
  const acceptanceChange =
    current === null
      ? 'Restaurants must accept the new version before their next switch-on.'
      : acceptFrom
        ? `Owners are told in their admin now and must accept from ${acceptFrom}. After that, an offline restaurant can't switch on without accepting.`
        : 'Owners are told in their admin now and must accept before an offline restaurant can switch on again.';

  // First publish affects no running shop (none has accepted anything); a republish can take one offline.
  const publishNote =
    current === null
      ? 'A live restaurant is never taken offline by this.'
      : acceptFrom
        ? `A running restaurant that has not accepted by ${acceptFrom} is taken offline, and its owner is emailed before and when that happens.`
        : 'A running restaurant that has not accepted is taken offline, and its owner is emailed before and when that happens.';

  return (
    <div className="glass-card rounded-2xl border border-line bg-white mt-6 p-6" data-testid="platform-terms-section">
      <h2 className="text-lg font-semibold text-ink">Platform terms</h2>
      <p className="text-sm text-muted mt-1">Between you and each restaurant. Not the terms a restaurant shows its own customers.</p>
      <p className="text-sm text-muted mt-1">
        {current
          ? `Current version ${current.versionLabel}, published ${formatDateTime(current.publishedAt)} by ${current.publishedByLabel}.`
          : 'Nothing published yet — restaurants are not asked to accept anything.'}
      </p>

      <WriteFieldset className="flex flex-col gap-4 mt-4">
        <div>
          <label className={labelClass} htmlFor="termsLanguage">Language</label>
          <select
            id="termsLanguage"
            className={inputClass}
            value={lang}
            onChange={(e) => setLang(e.target.value as MenuLanguage)}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {`${LANGUAGE_LABELS[l]}`}
                {form[l].trim().length === 0 ? ' • missing text' : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor={lang === 'de' ? 'termsDe' : 'termsEn'}>
            {`${LANGUAGE_LABELS[lang]} text (${lang === 'de' ? 'required' : 'optional'})`}
          </label>
          <textarea
            id={lang === 'de' ? 'termsDe' : 'termsEn'}
            rows={10}
            className={inputClass}
            value={form[lang]}
            onChange={(e) => update({ [lang]: e.target.value })}
          />
          {lang === 'de' && (
            <p className="text-xs text-muted mt-1">At least {MIN_PUBLISH_CHARS} characters are needed to publish.</p>
          )}
        </div>

        <WriteOnly>
          <div className="flex flex-wrap items-center gap-4">
            <button
              onClick={handleSave}
              disabled={isSaving || !isDirty}
              className="bg-accent text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-accent-strong disabled:opacity-50 transition-colors"
            >
              {isSaving ? 'Saving…' : 'Save draft'}
            </button>
            <button
              onClick={() => { setPublishError(null); setConfirming(true); }}
              disabled={!canPublish}
              className="border border-indigo-600 text-indigo-700 px-4 py-2 rounded-full text-sm font-medium hover:bg-indigo-50 disabled:opacity-50 transition-colors"
            >
              Publish
            </button>
            <UnsavedBadge show={isDirty} />
            {error && <p className="text-red-700 text-sm">{error}</p>}
            {saved && <p className="text-green-700 text-sm">Draft saved.</p>}
          </div>
          {isDirty && (
            <p className="text-xs text-muted mt-2">Save the draft first — publishing uses the saved draft.</p>
          )}
          {!isDirty && !germanLongEnough && (
            <p className="text-xs text-muted mt-2">
              The German text needs at least {MIN_PUBLISH_CHARS} characters before it can be published.
            </p>
          )}
        </WriteOnly>
      </WriteFieldset>

      {data.history.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-ink mb-2">Published versions</h3>
          <table className="w-full text-sm" data-testid="terms-history">
            <thead>
              <tr className="border-b border-line-soft">
                <th className="text-left py-2 text-xs font-semibold text-muted uppercase tracking-wider">Version</th>
                <th className="text-left py-2 text-xs font-semibold text-muted uppercase tracking-wider">Published</th>
                <th className="text-left py-2 text-xs font-semibold text-muted uppercase tracking-wider">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {[...data.history].reverse().map((v) => (
                <tr key={v.version}>
                  <td className="py-2 font-medium text-ink">{v.versionLabel}</td>
                  <td className="py-2 text-gray-700">{formatDateTime(v.publishedAt)}</td>
                  <td className="py-2 text-gray-700">{v.publishedByLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {confirming && (
        <ConfirmChangesDialog
          title="Publish these platform terms?"
          changes={[
            'Publishing creates a new version of the platform terms that applies to every restaurant.',
            acceptanceChange,
          ]}
          note={publishNote}
          onConfirm={handlePublish}
          onCancel={() => { setConfirming(false); setPublishError(null); }}
          confirming={isPublishing}
          error={publishError}
        />
      )}
    </div>
  );
}
