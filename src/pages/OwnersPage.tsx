import { useEffect, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePageTitle } from '../features/layout/usePageTitle';
import {
  useGetSystemConfigQuery,
  useListOwnersQuery,
  useUpdateSystemConfigMutation,
} from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import { Search, ChevronLeft, ChevronRight, User } from 'lucide-react';
import { ScrollableTableCard } from '../components/ui/ScrollableTableCard';
import { ErrorCard } from '../components/ui/ErrorCard';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { WriteFieldset } from '../auth/WriteOnly';
import { OwnerNotFoundPanel, OwnerPanel } from '../features/owners/OwnerPanel';
import {
  OWNERS_PAGE_SIZE,
  SEARCH_DEBOUNCE_MS,
  isAtLimit,
  parsePositiveInt,
  shopLimitLabel,
} from './owners-limits';
import { Badge } from '../components/ui/Badge';

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

function DefaultMaxShopsCard() {
  const { data: config } = useGetSystemConfigQuery();
  const [updateSystemConfig, { isLoading: isSaving }] = useUpdateSystemConfigMutation();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const current = config?.maxShopsDefault;
  const value = draft ?? (current !== undefined ? String(current) : '');
  const parsed = parsePositiveInt(value);
  const invalid = value !== '' && parsed === null;
  const canSave = parsed !== null && parsed !== current && !isSaving;

  const save = async () => {
    if (parsed === null) return;
    try {
      await updateSystemConfig({ updateSystemConfigRequestDto: { maxShopsDefault: parsed } }).unwrap();
      setDraft(null);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save the default. Please try again.'));
    }
  };

  return (
    <div className="mb-4">
      <div className="glass-card rounded-2xl border border-line bg-white px-4 py-2 flex items-center gap-3 w-full sm:w-auto sm:inline-flex">
        <WriteFieldset className="flex items-center gap-3 flex-wrap">
          <label
            htmlFor="default-max-shops"
            className="text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap"
          >
            Default max shops
          </label>
          <input
            id="default-max-shops"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={value}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
            aria-invalid={invalid}
            className="w-20 px-3 py-1 text-sm border border-line rounded-[10px] focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <button
            onClick={save}
            disabled={!canSave}
            className="px-3 py-1 text-sm rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>
        </WriteFieldset>
        {invalid && <p className="text-xs text-red-700">Enter a whole number of 1 or more.</p>}
        {error && <p className="text-xs text-red-700">{error}</p>}
      </div>
    </div>
  );
}

export function OwnersPage() {
  usePageTitle('Owners');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  // The open owner lives in the URL (`?owner=<userId>`), so deep links and back/forward work. Search and page are
  // component state of this same route element, so opening and closing the panel never touches them.
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const openOwnerId = params.get('owner');
  const [panelTrigger, setPanelTrigger] = useState<HTMLElement | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);

  const { data, isLoading, isError, error, isFetching, refetch } = useListOwnersQuery({
    search: debouncedSearch || undefined,
    page,
    pageSize: OWNERS_PAGE_SIZE,
  });
  const { data: config } = useGetSystemConfigQuery();

  const owners = data?.owners ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / (data?.pageSize || OWNERS_PAGE_SIZE)));

  const openPanel = (userId: string, trigger: HTMLElement) => {
    setPanelTrigger(trigger);
    navigate(`/owners?owner=${encodeURIComponent(userId)}`);
  };
  const rowKeyDown = (userId: string) => (e: KeyboardEvent<HTMLElement>) => {
    // Only a key pressed on the row itself; Enter on something inside the row keeps its own meaning.
    if (e.key === 'Enter' && e.target === e.currentTarget) openPanel(userId, e.currentTarget);
  };
  const closePanel = () => navigate('/owners', { replace: true });
  const openOwner = openOwnerId ? owners.find((o) => o.userId === openOwnerId) : undefined;

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  if (isLoading) {
    return <LoadingScreen title="Loading owners" subtitle="Fetching the latest owner list." />;
  }

  return (
    <div>
      <div className="mb-[18px]">
        <div>
          <div className="text-[13px] text-muted">Restaurants</div>
          <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Owners</h1>
          <p className="mt-1 text-sm text-muted">{data ? `${total} owners total` : ''}</p>
        </div>
      </div>

      <DefaultMaxShopsCard />

      <div className="mb-4 relative w-full sm:w-72">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 w-4 h-4 text-muted"
        />
        <label htmlFor="owners-search" className="sr-only">
          Search owners by email or name
        </label>
        <input
          id="owners-search"
          type="text"
          placeholder="Search by email or name..."
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="pl-9 pr-4 py-2 text-sm border border-line rounded-[10px] bg-white backdrop-blur focus:outline-none focus:ring-2 focus:ring-accent w-full"
        />
      </div>

      {isError && (
        <ErrorCard resource="owners" error={error} onRetry={() => refetch()} retrying={isFetching} />
      )}

      {!isError && owners.length === 0 && (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-muted">
          {debouncedSearch ? 'No owners match your search.' : 'No owners found.'}
        </div>
      )}

      {!isError && owners.length > 0 && (
        <>
          <div className="hidden sm:block">
            <ScrollableTableCard>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line-soft">
                    {['Owner', 'Email', 'Shop limit', 'Shops'].map((h) => (
                      <th
                        key={h}
                        className="text-left px-4 py-2 text-xs font-semibold text-muted uppercase tracking-wider"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {owners.map((owner) => (
                    <tr
                      key={owner.userId}
                      tabIndex={0}
                      onClick={(e) => openPanel(owner.userId, e.currentTarget)}
                      onKeyDown={rowKeyDown(owner.userId)}
                      className="cursor-pointer hover:bg-cream focus-visible:bg-cream focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent transition-colors"
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                          <div className="font-medium text-ink">{owner.name || '—'}</div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-muted">{owner.email ?? '—'}</td>
                      <td className="px-4 py-2.5 text-muted">{shopLimitLabel(owner)}</td>
                      <td className="px-4 py-2.5 text-muted">
                        <div className="flex items-center gap-2">
                          {owner.shopCount}
                          {isAtLimit(owner) && <Badge variant="warning">At limit</Badge>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollableTableCard>
          </div>

          <ul className="sm:hidden space-y-3" data-testid="owners-cards">
            {owners.map((owner) => (
              <li
                key={owner.userId}
                data-testid={`owner-card-${owner.userId}`}
                tabIndex={0}
                onClick={(e) => openPanel(owner.userId, e.currentTarget)}
                onKeyDown={rowKeyDown(owner.userId)}
                className="glass-card cursor-pointer rounded-2xl border border-line bg-white divide-y divide-line-soft overflow-hidden focus-visible:outline-2 focus-visible:outline-accent"
              >
                <div className="p-3 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <User className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                    <span className="font-medium text-ink break-words min-w-0">{owner.name || '—'}</span>
                    {isAtLimit(owner) && <Badge variant="warning">At limit</Badge>}
                  </div>
                  <div className="text-xs text-muted break-all">{owner.email ?? '—'}</div>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 px-3 py-2 text-xs">
                  <dt className="text-muted">Shop limit</dt>
                  <dd className="text-gray-700">{shopLimitLabel(owner)}</dd>
                  <dt className="text-muted">Shops</dt>
                  <dd className="text-gray-700">{owner.shopCount}</dd>
                </dl>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between mt-4 text-sm text-gray-600">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-line hover:bg-cream disabled:opacity-50"
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-line hover:bg-cream disabled:opacity-50"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}

      {openOwnerId &&
        (openOwner ? (
          <OwnerPanel
            key={openOwner.userId}
            owner={openOwner}
            globalDefault={config?.maxShopsDefault}
            onClose={closePanel}
            restoreFocusTo={panelTrigger}
          />
        ) : (
          <OwnerNotFoundPanel onClose={closePanel} restoreFocusTo={panelTrigger} />
        ))}
    </div>
  );
}
