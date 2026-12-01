import { usePageTitle } from '../features/layout/usePageTitle';
import { type ReactNode, useEffect, useState } from 'react';
import { useGetReferenceListsQuery, useUpdateReferenceListsMutation } from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import { formatDateTime } from '../utils/date';
import type { AllergenDef, FulfilmentMode, MenuLanguage, ReferenceListsResultDto, TaxRateRow } from '../services/api';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { ScrollableTableCard } from '../components/ui/ScrollableTableCard';
import { FULFILMENT_MODES, buildTaxRateRows, formatBasisPoints, formatEffectiveFrom, timeZoneForCountry } from './tax-rates';
import { WriteOnly, WriteFieldset } from '../auth/WriteOnly';
import { ErrorCard } from '../components/ui/ErrorCard';
import { summarizeReferenceListChanges, type ReferenceListsUpdateBody } from './reference-lists-diff';
import { DEFAULT_COUNTRY_CODE, SUPPORTED_COUNTRIES, countryOptionLabel } from '../features/countries/supportedCountries';
import { ConfirmChangesDialog } from '../components/ui/ConfirmChangesDialog';
import { UnsavedBadge } from '../components/ui/UnsavedBadge';
import { UnsavedChangesDialog } from '../components/ui/UnsavedChangesDialog';
import { FALLBACK_LANGUAGE, LANGUAGE_LABELS, SUPPORTED_LANGUAGES } from '../utils/languages';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';

/** Common shape of allergen, additive and tax-class rows. */
type ReferenceEntry = Pick<AllergenDef, 'id' | 'labels' | 'isActive'>;

const MODE_LABELS: Record<FulfilmentMode, string> = {
  collection: 'Collection',
  delivery: 'Delivery',
  dine_in: 'Dine-in',
};

function toUpdateBody(data: ReferenceListsResultDto): ReferenceListsUpdateBody {
  return {
    allergens: data.allergens,
    additives: data.additives,
    taxClasses: data.taxClasses,
    defaultTaxClassId: data.defaultTaxClassId,
    taxRates: data.taxRates,
  };
}

export function ReferenceListsPage() {
  usePageTitle('Food and tax lists');
  const [countryCode, setCountryCode] = useState(DEFAULT_COUNTRY_CODE);
  // A country change typed while the editor has unsaved edits waits here for the operator's answer.
  const [pendingCountry, setPendingCountry] = useState<string | null>(null);
  const [editorDirty, setEditorDirty] = useState(false);
  // `currentData`, not `data`: RTK Query keeps `data` (and `isLoading` false) as the PREVIOUS arg's
  // result while a new arg is fetching, so `data` would render the old country's lists under the new
  // code. `currentData` is only ever the result for the arg currently in use. The `key` below remounts
  // the editor on a country change but cannot help if it is handed the stale `data`.
  const { currentData, isFetching, isError, error, refetch } = useGetReferenceListsQuery(
    { countryCode },
  );

  function handleCountryInput(next: string) {
    if (next === countryCode) return;
    if (editorDirty) setPendingCountry(next);
    else setCountryCode(next);
  }

  return (
    <div>
      {pendingCountry !== null && (
        <UnsavedChangesDialog
          onStay={() => setPendingCountry(null)}
          onDiscard={() => {
            setCountryCode(pendingCountry);
            setPendingCountry(null);
          }}
        />
      )}
      <div className="mb-[18px] flex items-start justify-between gap-4">
        <div>
          <div className="text-[13px] text-muted">Platform</div>
          <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Food and tax lists</h1>
          <p className="mt-1 text-sm text-muted">
            Allergens, additives and tax classes are platform-wide, one list per country.
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reference-country" className="text-[13px] font-semibold text-ink">Country</label>
          <select
            id="reference-country"
            value={countryCode}
            onChange={(e) => handleCountryInput(e.target.value)}
            className="border border-line rounded-[10px] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          >
            {SUPPORTED_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>{countryOptionLabel(c)}</option>
            ))}
          </select>
        </div>
      </div>

      {currentData ? (
        <ReferenceListsEditor
          key={countryCode}
          countryCode={countryCode}
          data={currentData}
          canSave={!isFetching}
          onDirtyChange={setEditorDirty}
        />
      ) : isError ? (
        <ErrorCard resource="reference lists" error={error} onRetry={() => refetch()} retrying={isFetching} />
      ) : (
        <LoadingScreen title="Loading lists" subtitle="Fetching allergens, additives and tax rates." />
      )}
    </div>
  );
}

function ReferenceListsEditor({
  countryCode,
  data,
  canSave,
  onDirtyChange,
}: {
  countryCode: string;
  data: ReferenceListsResultDto;
  /** False while a fetch is in flight, so a save never races a refresh of the base data. */
  canSave: boolean;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [updateReferenceLists, { isLoading: isSaving }] = useUpdateReferenceListsMutation();
  // Initialised once from the loaded data (this component remounts, via the `key={countryCode}`
  // above, whenever the country changes) so edits never fight a background refetch.
  const [draft, setDraft] = useState<ReferenceListsUpdateBody>(() => toUpdateBody(data));
  const [originalCounts] = useState(() => ({
    allergens: data.allergens.length,
    additives: data.additives.length,
    taxClasses: data.taxClasses.length,
  }));
  const [labelLang, setLabelLang] = useState<MenuLanguage>(FALLBACK_LANGUAGE);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const isDirty = JSON.stringify(draft) !== JSON.stringify(toUpdateBody(data));
  const blocker = useUnsavedGuard(isDirty);
  useEffect(() => {
    onDirtyChange(isDirty);
    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  function addRow<K extends 'allergens' | 'additives' | 'taxClasses'>(
    list: K,
    row: ReferenceListsUpdateBody[K][number],
  ) {
    setSaved(false);
    setDraft((prev) => ({ ...prev, [list]: [...prev[list], row] }));
  }

  function updateRow<K extends 'allergens' | 'additives' | 'taxClasses'>(
    list: K,
    idx: number,
    patch: Partial<ReferenceListsUpdateBody[K][number]>,
  ) {
    setSaved(false);
    setDraft((prev) => ({
      ...prev,
      [list]: prev[list].map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    }));
  }

  function addTaxRates(rows: TaxRateRow[]) {
    setSaved(false);
    setDraft((prev) => ({ ...prev, taxRates: [...prev.taxRates, ...rows] }));
  }

  async function handleSave() {
    setError(null);
    setSaved(false);
    try {
      await updateReferenceLists({ countryCode, body: draft }).unwrap();
      setSaved(true);
      setConfirming(false);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save lists'));
    }
  }

  return (
    <WriteFieldset className="space-y-6">
      {blocker.state === 'blocked' && (
        <UnsavedChangesDialog onStay={() => blocker.reset()} onDiscard={() => blocker.proceed()} />
      )}
      {confirming && (
        <ConfirmChangesDialog
          title="Save food & tax lists?"
          changes={summarizeReferenceListChanges(toUpdateBody(data), draft, countryCode)}
          note={`This changes food and tax data for every restaurant in ${countryCode}.`}
          onConfirm={handleSave}
          onCancel={() => { setConfirming(false); setError(null); }}
          confirming={isSaving}
          error={error}
        />
      )}
      <p className="text-xs text-muted">
        {data.updatedAt ? `Last changed ${formatDateTime(data.updatedAt)}` : 'No changes yet.'}
      </p>

      <div className="flex items-center gap-2">
        <label htmlFor="reference-label-language" className="text-sm font-medium text-ink">Label language</label>
        <select
          id="reference-label-language"
          value={labelLang}
          onChange={(e) => setLabelLang(e.target.value as MenuLanguage)}
          className="border border-line rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
        >
          {SUPPORTED_LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {LANGUAGE_LABELS[l]}
              {[...draft.allergens, ...draft.additives, ...draft.taxClasses].some((row) => row.labels[l].trim() === '')
                ? ' • missing text'
                : ''}
            </option>
          ))}
        </select>
      </div>

      <EntryTable
        title="Allergens"
        labelLang={labelLang}
        addLabel="Add allergen"
        rows={draft.allergens}
        firstEditableIndex={originalCounts.allergens}
        onAdd={() => addRow('allergens', { id: '', labels: { de: '', en: '' }, isActive: true })}
        onChange={(idx, patch) => updateRow('allergens', idx, patch)}
      />

      <EntryTable
        title="Additives"
        labelLang={labelLang}
        addLabel="Add additive"
        rows={draft.additives}
        firstEditableIndex={originalCounts.additives}
        onAdd={() => addRow('additives', { id: '', code: 0, labels: { de: '', en: '' }, isActive: true })}
        onChange={(idx, patch) => updateRow('additives', idx, patch)}
        extraHeader={<th className="text-left px-4 py-2 text-xs font-semibold text-muted uppercase tracking-wider">No.</th>}
        extraCell={(row, idx) => (
          <td className="px-4 py-2">
            <input
              type="number"
              value={row.code}
              onChange={(e) => updateRow('additives', idx, { code: Number(e.target.value) })}
              className="border border-line rounded px-2 py-1 text-xs w-16 focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </td>
        )}
        extraMobile={(row, idx) => (
          <label className="flex items-center gap-2 text-xs text-muted">
            No.
            <input
              type="number"
              value={row.code}
              onChange={(e) => updateRow('additives', idx, { code: Number(e.target.value) })}
              className="border border-line rounded px-2 py-1.5 text-sm w-24 focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </label>
        )}
      />

      <EntryTable
        title="Tax classes"
        labelLang={labelLang}
        addLabel="Add tax class"
        rows={draft.taxClasses}
        firstEditableIndex={originalCounts.taxClasses}
        onAdd={() => addRow('taxClasses', { id: '', labels: { de: '', en: '' }, isActive: true })}
        onChange={(idx, patch) => updateRow('taxClasses', idx, patch)}
        extraHeader={<th className="text-center px-4 py-2 text-xs font-semibold text-muted uppercase tracking-wider">Default</th>}
        extraCell={(row) => (
          <td className="px-4 py-2 text-center">
            <input
              type="radio"
              name="defaultTaxClass"
              aria-label={`Set ${row.labels.en || row.id} as default tax class`}
              checked={draft.defaultTaxClassId === row.id}
              onChange={() => {
                setSaved(false);
                setDraft((prev) => ({ ...prev, defaultTaxClassId: row.id }));
              }}
              className="w-4 h-4 accent-accent"
            />
          </td>
        )}
        extraMobile={(row) => (
          <label className="flex items-center gap-2 text-xs text-muted">
            <input
              type="radio"
              name="defaultTaxClassMobile"
              checked={draft.defaultTaxClassId === row.id}
              onChange={() => {
                setSaved(false);
                setDraft((prev) => ({ ...prev, defaultTaxClassId: row.id }));
              }}
              className="w-4 h-4 accent-accent"
            />
            Default
          </label>
        )}
      />

      <TaxRatesSection taxRates={draft.taxRates} taxClasses={draft.taxClasses} countryCode={countryCode} onAdd={addTaxRates} />

      <WriteOnly>
        <div className="glass-card rounded-2xl border border-line bg-white px-4 py-3 flex items-center gap-4">
          <button
            onClick={() => { setError(null); setConfirming(true); }}
            disabled={isSaving || !isDirty || !canSave}
            className="bg-accent text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-accent-strong disabled:opacity-50 transition-colors"
          >
            {isSaving ? 'Saving…' : 'Save lists'}
          </button>
          <UnsavedBadge show={isDirty} />
          {saved && <p className="text-green-700 text-sm">Saved.</p>}
        </div>
      </WriteOnly>
    </WriteFieldset>
  );
}

function EntryTable<T extends ReferenceEntry>({
  title,
  addLabel,
  rows,
  firstEditableIndex,
  onAdd,
  onChange,
  extraHeader,
  extraCell,
  extraMobile,
  labelLang,
}: {
  title: string;
  labelLang: MenuLanguage;
  addLabel: string;
  rows: T[];
  firstEditableIndex: number;
  onAdd: () => void;
  onChange: (idx: number, patch: Partial<T>) => void;
  extraHeader?: ReactNode;
  extraCell?: (row: T, idx: number) => ReactNode;
  /** Mobile (below sm) equivalent of `extraCell`: a labelled control, not a <td>. */
  extraMobile?: (row: T, idx: number) => ReactNode;
}) {
  const columnCount = extraHeader ? 4 : 3;

  return (
    <div className="glass-card rounded-2xl border border-line bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-line-soft flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        <WriteOnly>
          <button
            onClick={onAdd}
            className="text-xs text-accent hover:text-accent-strong font-medium transition-colors"
          >
            + {addLabel}
          </button>
        </WriteOnly>
      </div>
      <ul className="sm:hidden divide-y divide-line-soft" data-testid={`${title}-mobile-list`}>
        {rows.length === 0 && <li className="px-4 py-4 text-xs text-muted">No entries yet.</li>}
        {rows.map((row, idx) => (
          <li key={idx} className="px-4 py-3 space-y-2">
            {idx >= firstEditableIndex ? (
              <input
                value={row.id}
                onChange={(e) => onChange(idx, { id: e.target.value } as Partial<T>)}
                placeholder="id"
                aria-label={`${title} ID`}
                className="border border-line rounded px-2 py-1.5 text-sm w-full font-mono focus:outline-none focus:ring-2 focus:ring-accent"
              />
            ) : (
              <p className="font-mono text-xs text-muted">{row.id}</p>
            )}
            <label className="block text-xs text-muted">
              {LANGUAGE_LABELS[labelLang]}
              <input
                value={row.labels[labelLang]}
                onChange={(e) => onChange(idx, { labels: { ...row.labels, [labelLang]: e.target.value } } as Partial<T>)}
                className="mt-0.5 border border-line rounded px-2 py-1.5 text-sm text-ink w-full focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </label>
            {extraMobile?.(row, idx)}
            <label className="flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={row.isActive}
                onChange={(e) => onChange(idx, { isActive: e.target.checked } as Partial<T>)}
                className="w-4 h-4 accent-accent"
              />
              Active
            </label>
          </li>
        ))}
      </ul>
      <div className="hidden sm:block">
      <ScrollableTableCard bare>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line-soft">
            <th className="text-left px-6 py-2 text-xs font-semibold text-muted uppercase tracking-wider">ID</th>
            <th className="text-left px-4 py-2 text-xs font-semibold text-muted uppercase tracking-wider">Label</th>
            {extraHeader}
            <th className="text-center px-4 py-2 text-xs font-semibold text-muted uppercase tracking-wider">Active</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line-soft">
          {rows.length === 0 && (
            <tr>
              <td colSpan={columnCount} className="px-4 py-3 text-xs text-muted">No entries yet.</td>
            </tr>
          )}
          {rows.map((row, idx) => {
            const idIsEditable = idx >= firstEditableIndex;
            return (
              <tr key={idx} className="hover:bg-cream transition-colors">
                <td className="px-6 py-2">
                  {idIsEditable ? (
                    <input
                      value={row.id}
                      onChange={(e) => onChange(idx, { id: e.target.value } as Partial<T>)}
                      placeholder="id"
                      className="border border-line rounded px-2 py-1 text-xs w-28 font-mono focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  ) : (
                    <span className="font-mono text-xs text-muted">{row.id}</span>
                  )}
                </td>
                <td className="px-4 py-2">
                  <input
                    value={row.labels[labelLang]}
                    onChange={(e) =>
                      onChange(idx, { labels: { ...row.labels, [labelLang]: e.target.value } } as Partial<T>)
                    }
                    className="border border-line rounded px-2 py-1 text-xs w-full focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </td>
                {extraCell?.(row, idx)}
                <td className="px-4 py-2 text-center">
                  <input
                    type="checkbox"
                    checked={row.isActive}
                    onChange={(e) => onChange(idx, { isActive: e.target.checked } as Partial<T>)}
                    className="w-4 h-4 accent-accent"
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </ScrollableTableCard>
      </div>
    </div>
  );
}

function TaxRatesSection({
  taxRates,
  taxClasses,
  countryCode,
  onAdd,
}: {
  taxRates: TaxRateRow[];
  taxClasses: ReferenceEntry[];
  countryCode: string;
  onAdd: (rows: TaxRateRow[]) => void;
}) {
  const [taxClassId, setTaxClassId] = useState(taxClasses[0]?.id ?? '');
  const [mode, setMode] = useState<FulfilmentMode | 'all'>('all');
  const [pct, setPct] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const timeZone = timeZoneForCountry(countryCode);

  function handleAdd() {
    const rows = buildTaxRateRows({ taxClassId, mode, pct, startsOn, countryCode });
    if (!rows) return;
    onAdd(rows);
    setPct('');
    setStartsOn('');
  }

  return (
    <div className="glass-card rounded-2xl border border-line bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-line-soft">
        <h2 className="text-sm font-semibold text-ink">Tax rates</h2>
        <p className="text-xs text-muted mt-0.5">Existing rows can&rsquo;t be edited — add a new row instead. Every active class needs a rate in effect now for all three modes.</p>
      </div>
      <ul className="sm:hidden divide-y divide-line-soft" data-testid="tax-rates-mobile-list">
        {taxRates.length === 0 && <li className="px-4 py-4 text-xs text-muted">No rates yet.</li>}
        {taxRates.map((row, idx) => (
          <li key={idx} className="px-4 py-3 text-sm text-gray-700">
            <p className="font-medium text-ink">
              {taxClasses.find((c) => c.id === row.taxClassId)?.labels.en ?? row.taxClassId}
            </p>
            <p className="text-xs text-muted">
              Mode: <span className="text-gray-700">{MODE_LABELS[row.fulfilmentMode]}</span>
            </p>
            <p className="text-xs text-muted">
              Rate: <span className="text-gray-700">{formatBasisPoints(row.rateBasisPoints)}</span>
            </p>
            <p className="text-xs text-muted">
              Effective from: <span className="text-gray-700">{formatEffectiveFrom(row.effectiveFrom, timeZone)}</span>
            </p>
          </li>
        ))}
      </ul>
      <div className="hidden sm:block">
      <ScrollableTableCard bare>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line-soft">
            <th className="text-left px-6 py-2 text-xs font-semibold text-muted uppercase tracking-wider">Class</th>
            <th className="text-left px-4 py-2 text-xs font-semibold text-muted uppercase tracking-wider">Mode</th>
            <th className="text-left px-4 py-2 text-xs font-semibold text-muted uppercase tracking-wider">Rate</th>
            <th className="text-left px-4 py-2 text-xs font-semibold text-muted uppercase tracking-wider">Effective from</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line-soft">
          {taxRates.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-3 text-xs text-muted">No rates yet.</td>
            </tr>
          )}
          {taxRates.map((row, idx) => (
            <tr key={idx}>
              <td className="px-6 py-2 text-gray-700">
                {taxClasses.find((c) => c.id === row.taxClassId)?.labels.en ?? row.taxClassId}
              </td>
              <td className="px-4 py-2 text-gray-700">{MODE_LABELS[row.fulfilmentMode]}</td>
              <td className="px-4 py-2 text-gray-700">{formatBasisPoints(row.rateBasisPoints)}</td>
              <td className="px-4 py-2 text-gray-700">{formatEffectiveFrom(row.effectiveFrom, timeZone)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </ScrollableTableCard>
      </div>

      <WriteOnly>
      <div className="px-4 py-3 border-t border-line-soft flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="tax-rate-class" className="text-xs text-muted">Class</label>
          <select
            id="tax-rate-class"
            value={taxClassId}
            onChange={(e) => setTaxClassId(e.target.value)}
            className="border border-line rounded-[10px] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          >
            {taxClasses.length === 0 && <option value="">No tax classes yet</option>}
            {taxClasses.map((c) => (
              <option key={c.id} value={c.id}>{c.labels.en || c.id}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="tax-rate-mode" className="text-xs text-muted">Mode</label>
          <select
            id="tax-rate-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as FulfilmentMode | 'all')}
            className="border border-line rounded-[10px] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="all">All three</option>
            {FULFILMENT_MODES.map((m) => (
              <option key={m} value={m}>{MODE_LABELS[m]}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="tax-rate-pct" className="text-xs text-muted">Rate %</label>
          <input
            id="tax-rate-pct"
            type="number"
            step="0.01"
            min="0"
            value={pct}
            onChange={(e) => setPct(e.target.value)}
            className="w-20 border border-line rounded-[10px] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="tax-rate-starts-on" className="text-xs text-muted">Starts on</label>
          <input
            id="tax-rate-starts-on"
            type="date"
            value={startsOn}
            onChange={(e) => setStartsOn(e.target.value)}
            className="border border-line rounded-[10px] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <button
          onClick={handleAdd}
          className="text-xs text-accent hover:text-accent-strong font-medium transition-colors px-2 py-2"
        >
          + Add rate
        </button>
      </div>
      </WriteOnly>
    </div>
  );
}
