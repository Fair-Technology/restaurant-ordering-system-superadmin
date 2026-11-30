import { usePageTitle } from '../features/layout/usePageTitle';
import { useState } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { useGetAuditEntriesQuery } from '../services/api';
import type { AuditEntry } from '../services/api';
import { ChevronDown, ChevronRight, ChevronLeft } from 'lucide-react';
import { useShopName } from './shop-name';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { formatDateTime } from '../utils/date';
import { AREA_FILTERS, AREA_LABELS, ENTITY_TYPE_COLORS, actionLabel, actorDisplayLabel, entityTypeLabel } from './shop-activity-labels';
import type { AreaFilter } from './shop-activity-labels';

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (Array.isArray(v)) return v.join(', ') || '[]';
  return String(v);
}

export function AuditEntryCard({
  entry,
  actorLabel,
  actorDeleted,
}: {
  entry: AuditEntry;
  actorLabel: string;
  actorDeleted?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const actionText = actionLabel(entry.action);
  const badgeClass = ENTITY_TYPE_COLORS[entry.entityType] ?? 'bg-gray-100 text-gray-700';
  const badgeLabel = entityTypeLabel(entry.entityType);
  const hasDetails = entry.changes && entry.changes.length > 0;

  return (
    <div className="glass-card rounded-2xl border border-line bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3 min-w-0">
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${badgeClass}`}>
            {badgeLabel}
          </span>
          <div className="min-w-0">
            <p className="text-sm text-gray-700">
              <span className="font-medium text-ink">{actorDisplayLabel(actorLabel, actorDeleted ?? false)}</span>{' '}
              {actionText}{' '}
              <span className="font-semibold text-indigo-800">{actorDisplayLabel(entry.entityName, entry.entityDeleted ?? false)}</span>
            </p>
            <p className="text-xs text-muted mt-0.5">
              {formatDateTime(entry.timestamp)}
            </p>
          </div>
        </div>
        {hasDetails && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex-shrink-0 text-muted hover:text-accent-strong transition-colors"
          >
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        )}
      </div>

      {expanded && hasDetails && (
        <div className="mt-3 pt-3 border-t border-line-soft space-y-2">
          {entry.changes && entry.changes.length > 0 && (
            <div className="space-y-1">
              {entry.changes.map((c, i) => (
                <div key={i} className="text-xs text-gray-600 flex gap-1 flex-wrap">
                  <span className="font-mono font-medium text-ink">{c.field}:</span>
                  <span className="text-red-500 line-through">{formatValue(c.from)}</span>
                  <span className="text-muted">→</span>
                  <span className="text-green-600">{formatValue(c.to)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ShopActivityPage() {
  usePageTitle('Activity');
  const { shopId } = useParams<{ shopId: string }>();
  const location = useLocation();
  const resolvedName = useShopName(shopId);
  // Router state gives an instant name when arriving from the shops list; the query covers direct links/refresh.
  const shopName = resolvedName ?? (location.state as { shopName?: string } | null)?.shopName ?? 'Shop';
  const [page, setPage] = useState(1);
  const [area, setArea] = useState<AreaFilter>('all');
  const pageSize = 20;

  const { data, isLoading, isError } = useGetAuditEntriesQuery(
    { shopId: shopId!, page, pageSize, ...(area !== 'all' ? { area } : {}) },
    { skip: !shopId },
  );

  const entries = data?.entries ?? [];

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  if (isLoading) {
    return <LoadingScreen title="Loading activity" subtitle="Fetching the latest audit trail for this shop." />;
  }

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted mb-6">
        <Link to="/shops" className="hover:text-accent-strong transition-colors">
          All Shops
        </Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-ink font-medium">{shopName}</span>
        <ChevronRight className="w-4 h-4" />
        <span>Activity</span>
      </div>

      <div className="mb-[18px] flex items-center justify-between gap-4 flex-wrap">
        <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Activity Log</h1>

        {/* Area filter (server-side) */}
        <select
          value={area}
          onChange={(e) => { setArea(e.target.value as AreaFilter); setPage(1); }}
          className="text-sm border border-line rounded-[10px] bg-white backdrop-blur px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent"
        >
          {AREA_FILTERS.map((a) => (
            <option key={a} value={a}>{AREA_LABELS[a]}</option>
          ))}
        </select>
      </div>

      {isError && (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-red-500">
          Failed to load activity log.
        </div>
      )}

      {!isError && entries.length === 0 && (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-muted">
          No activity entries found.
        </div>
      )}

      {!isError && entries.length > 0 && (
        <div className="space-y-3">
          {entries.map((entry) => (
            <AuditEntryCard
              key={entry.id}
              entry={entry}
              actorLabel={data?.actorLabels[`${entry.actorType}:${entry.actorId}`]?.label ?? entry.actorId}
              actorDeleted={data?.actorLabels[`${entry.actorType}:${entry.actorId}`]?.deleted}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {data && data.total > pageSize && (
        <div className="mt-6 flex items-center justify-between text-sm">
          <span className="text-muted">
            Page {page} of {totalPages} · {data.total} entries
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-line bg-white text-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-cream transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-line bg-white text-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-cream transition-colors"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
