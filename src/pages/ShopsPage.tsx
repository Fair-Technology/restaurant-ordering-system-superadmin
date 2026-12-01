import { usePageTitle } from '../features/layout/usePageTitle';
import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useGetShopsQuery } from '../services/api';
import { formatDate } from '../utils/date';
import { Store, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { getShopStatus, STATUS_STYLE } from './shop-status';
import { ScrollableTableCard } from '../components/ui/ScrollableTableCard';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { ErrorCard } from '../components/ui/ErrorCard';
import { LegalBadgePill } from '../features/shops/LegalBadgePill';
import { parseLegalFilter } from './shop-legal';
import { PAGE_SIZE, countShops, filterShops, pageOf } from './shops-list';
import { ShopPanel } from '../features/shops/ShopPanel';
import { parseShopPanelSection, shopPanelPath, type ShopPanelSection } from '../features/shops/shopPanelRoute';

export function ShopsPage() {
  usePageTitle('Shops');
  const { data: shops, isLoading, isError, error, isFetching, refetch } = useGetShopsQuery();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showDeleted, setShowDeleted] = useState(false);
  // The open shop and section live in the URL, so deep links and back/forward work. Search and page are
  // component state of this same route element, so opening and closing the panel never touches them.
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const legalFilter = parseLegalFilter(params.get('legal'));
  const runningOnly = params.get('status') === 'running';
  const openShopId = params.get('shop');
  const openSection = parseShopPanelSection(params.get('section'));
  const [panelTrigger, setPanelTrigger] = useState<HTMLElement | null>(null);

  const openPanel = (shopId: string, trigger: HTMLElement) => {
    setPanelTrigger(trigger);
    navigate(shopPanelPath(shopId));
  };
  const rowKeyDown = (shopId: string) => (e: KeyboardEvent<HTMLElement>) => {
    // Only a key pressed on the row itself; Enter on a link or button inside keeps its own meaning.
    if (e.key === 'Enter' && e.target === e.currentTarget) openPanel(shopId, e.currentTarget);
  };
  const changeSection = (section: ShopPanelSection) => {
    if (openShopId) navigate(shopPanelPath(openShopId, section), { replace: true });
  };
  const closePanel = () => navigate('/shops', { replace: true });

  const { active: activeCount, deleted: deletedCount } = countShops(shops?.shops ?? []);
  const shopWord = (n: number) => (n === 1 ? 'shop' : 'shops');
  const subtitle =
    showDeleted && deletedCount > 0
      ? `${activeCount} ${shopWord(activeCount)} (${deletedCount} deleted)`
      : `${activeCount} ${shopWord(activeCount)} total`;
  const filtered = filterShops(shops?.shops ?? [], search, showDeleted, legalFilter, runningOnly);

  const { pageItems, totalPages } = pageOf(filtered, page, PAGE_SIZE);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  if (isLoading) {
    return <LoadingScreen title="Loading shops" subtitle="Fetching the latest shop list." />;
  }

  return (
    <div>
      <div className="mb-[18px] flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[13px] text-muted">Restaurants</div>
          <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Shops</h1>
          <p className="mt-1 text-sm text-muted">
            {shops ? subtitle : ''}
          </p>
        </div>
        <div className="flex items-center gap-4 flex-wrap w-full sm:w-auto">
        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
          <input
            type="checkbox"
            checked={showDeleted}
            onChange={(e) => {
              setShowDeleted(e.target.checked);
              setPage(1);
            }}
            className="rounded border-gray-300 accent-accent"
          />
          Show deleted
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          <span>Legal</span>
          <select
            aria-label={'Legal documents'}
            value={legalFilter}
            onChange={(e) => {
              const qs = new URLSearchParams();
              qs.set('legal', parseLegalFilter(e.target.value));
              if (runningOnly) qs.set('status', 'running');
              navigate(`/shops?${qs.toString()}`);
              setPage(1);
            }}
            className="py-2 pl-3 pr-8 text-sm border border-line rounded-[10px] bg-white focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="all">All</option>
            <option value="open">Open documents</option>
            <option value="overdue">Overdue only</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          <span>Status</span>
          <select
            aria-label="Shop status"
            value={runningOnly ? 'running' : 'all'}
            onChange={(e) => {
              const nextStatus = e.target.value === 'running' ? 'running' : 'all';
              const qs = new URLSearchParams();
              qs.set('legal', legalFilter);
              if (nextStatus === 'running') qs.set('status', nextStatus);
              navigate(`/shops?${qs.toString()}`);
              setPage(1);
            }}
            className="py-2 pl-3 pr-8 text-sm border border-line rounded-[10px] bg-white focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="all">All</option>
            <option value="running">Running only</option>
          </select>
        </label>
        <div className="relative flex-1 sm:flex-none">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 w-4 h-4 text-muted"
          />
          <label htmlFor="shops-search" className="sr-only">
            Search shops by name
          </label>
          <input
            id="shops-search"
            type="text"
            placeholder="Search by name..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-9 pr-4 py-2 text-sm border border-line rounded-[10px] bg-white backdrop-blur focus:outline-none focus:ring-2 focus:ring-accent w-full sm:w-56"
          />
        </div>
        </div>
      </div>

      {isError && (
        <ErrorCard resource="shops" error={error} onRetry={() => refetch()} retrying={isFetching} />
      )}

      {!isError && filtered.length === 0 && (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-muted">
          {search ? 'No shops match your search.' : 'No shops found.'}
        </div>
      )}

      {!isError && pageItems.length > 0 && (
        <>
          <div className="hidden sm:block">
          <ScrollableTableCard>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line-soft">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                    Shop
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                    Status
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                    Legal
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden lg:table-cell">
                    Created
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pageItems.map((shop) => {
                  const status = getShopStatus(shop);
                  return (
                  <tr
                    key={shop.id}
                    tabIndex={0}
                    onClick={(e) => openPanel(shop.id, e.currentTarget)}
                    onKeyDown={rowKeyDown(shop.id)}
                    className={`cursor-pointer hover:bg-cream focus-visible:bg-cream focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent transition-colors ${shop.isDeleted ? 'opacity-60' : ''}`}
                  >
                    <td className="px-6 py-2">
                      <div className="flex items-center gap-2">
                        <Store className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                        <div className="flex flex-col min-w-0">
                        <span className="font-medium text-ink">{shop.name}</span>
                        <span className="text-xs text-muted">{shop.slug}</span>
                        <span className="hidden sm:inline lg:hidden text-xs text-muted">Created {formatDate(shop.createdAt)}</span>
                        </div>
                        {shop.isDeleted && (
                          <span className="text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded">
                            {shop.deletedAt ? `Deleted ${formatDate(shop.deletedAt)}` : 'Deleted'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-2">
                      {(() => {
                        return (
                          <div className="flex flex-col items-start gap-1">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span
                                className={`text-xs px-1.5 py-0.5 rounded whitespace-nowrap ${STATUS_STYLE[status.kind]}`}
                              >
                                {status.label}
                              </span>
                              {status.ordersPaused && (
                                <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                                  Orders paused
                                </span>
                              )}
                            </div>
                            {shop.offlineBySuperadmin && shop.offlineBySuperadminReason && (
                              <span
                                title={shop.offlineBySuperadminReason}
                                className="text-xs text-muted max-w-[16rem] break-words line-clamp-2"
                              >
                                Reason: {shop.offlineBySuperadminReason}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-2">
                      <LegalBadgePill summary={shop.legalSummary} />
                    </td>
                    <td className="px-6 py-2 text-muted whitespace-nowrap hidden lg:table-cell">
                      {formatDate(shop.createdAt)}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </ScrollableTableCard>
          </div>

          <ul className="sm:hidden space-y-3" data-testid="shops-cards">
            {pageItems.map((shop) => {
              const status = getShopStatus(shop);
              return (
                <li
                  key={shop.id}
                  data-testid={`shop-card-${shop.id}`}
                  tabIndex={0}
                  onClick={(e) => openPanel(shop.id, e.currentTarget)}
                  onKeyDown={rowKeyDown(shop.id)}
                  className={`glass-card cursor-pointer rounded-2xl border border-line bg-white p-4 space-y-2 overflow-hidden focus-visible:outline-2 focus-visible:outline-accent ${shop.isDeleted ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <Store className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                      <span className="font-medium text-ink break-words min-w-0">{shop.name}</span>
                      <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_STYLE[status.kind]}`}>
                        {status.label}
                      </span>
                      {status.ordersPaused && (
                        <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                          Orders paused
                        </span>
                      )}
                      <LegalBadgePill summary={shop.legalSummary} />
                      {shop.isDeleted && (
                        <span className="text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded">
                          {shop.deletedAt ? `Deleted ${formatDate(shop.deletedAt)}` : 'Deleted'}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted flex-wrap">
                    <span className="break-all">{shop.slug}</span>
                    <span>Created {formatDate(shop.createdAt)}</span>
                  </div>
                  {shop.offlineBySuperadmin && shop.offlineBySuperadminReason && (
                    <div title={shop.offlineBySuperadminReason} className="text-xs text-muted break-words line-clamp-2">
                      Reason: {shop.offlineBySuperadminReason}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-muted">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-line bg-white hover:bg-cream disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                Prev
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-line bg-white hover:bg-cream disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}

      {openShopId && (
        <ShopPanel
          key={openShopId}
          shopId={openShopId}
          section={openSection}
          onSectionChange={changeSection}
          onClose={closePanel}
          restoreFocusTo={panelTrigger}
        />
      )}
    </div>
  );
}
