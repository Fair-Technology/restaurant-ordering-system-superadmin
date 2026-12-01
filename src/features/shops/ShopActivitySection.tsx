import { useState } from 'react';
import { useGetAuditEntriesQuery } from '../../services/api';
import type { AuditEntry, AuditChange } from '../../services/api';
import { ChevronDown, ChevronRight, ChevronLeft } from 'lucide-react';
import { LoadingScreen } from '../../components/ui/LoadingScreen';
import { ErrorCard } from '../../components/ui/ErrorCard';
import { formatDateTime, formatDateTimeRange, formatTimeOnly } from '../../utils/date';
import { groupActivityEntries, timestampRange } from './activityGrouping';
import { AREA_FILTERS, AREA_LABELS, ENTITY_TYPE_COLORS, actionLabel, actorDisplayLabel, entityTypeLabel } from '../../pages/shop-activity-labels';
import type { AreaFilter } from '../../pages/shop-activity-labels';

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (Array.isArray(v)) return v.join(', ') || '[]';
  return String(v);
}

function ChangeRows({ changes }: { changes: AuditChange[] }) {
  return (
    <div className="space-y-1">
      {changes.map((c, i) => (
        <div key={i} className="text-xs text-gray-600 flex gap-1 flex-wrap">
          <span className="font-mono font-medium text-ink">{c.field}:</span>
          <span className="text-red-600 line-through">{formatValue(c.from)}</span>
          <span className="text-muted">→</span>
          <span className="text-green-700">{formatValue(c.to)}</span>
        </div>
      ))}
    </div>
  );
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
  const hasDetails = (entry.changes && entry.changes.length > 0) || entry.actorType === 'system';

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
            aria-expanded={expanded}
            aria-label={`${actorDisplayLabel(actorLabel, actorDeleted ?? false)} ${actionText} ${actorDisplayLabel(entry.entityName, entry.entityDeleted ?? false)}, ${formatDateTime(entry.timestamp)}`}
            className="flex-shrink-0 text-muted hover:text-accent-strong transition-colors"
          >
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        )}
      </div>

      {expanded && hasDetails && (
        <div className="mt-3 pt-3 border-t border-line-soft space-y-2">
          {entry.actorType === 'system' && (
            <div className="text-xs text-gray-600 flex gap-1">
              <span className="font-mono font-medium text-ink">Job:</span>
              <span>{entry.actorId}</span>
            </div>
          )}
          {entry.changes && entry.changes.length > 0 && <ChangeRows changes={entry.changes} />}
        </div>
      )}
    </div>
  );
}

export function AuditEntryGroupCard({
  entries,
  actorLabel,
  actorDeleted,
}: {
  entries: AuditEntry[];
  actorLabel: string;
  actorDeleted?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const first = entries[0];
  const { startIso, endIso } = timestampRange(entries);
  const actionText = actionLabel(first.action);
  const actor = actorDisplayLabel(actorLabel, actorDeleted ?? false);
  const entity = actorDisplayLabel(first.entityName, first.entityDeleted ?? false);
  const badgeClass = ENTITY_TYPE_COLORS[first.entityType] ?? 'bg-gray-100 text-gray-700';
  const range = formatDateTimeRange(startIso, endIso);

  return (
    <div className="glass-card rounded-2xl border border-line bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3 min-w-0">
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${badgeClass}`}>
            {entityTypeLabel(first.entityType)}
          </span>
          <div className="min-w-0">
            <p className="text-sm text-gray-700">
              <span className="font-medium text-ink">{actor}</span>{' '}
              {actionText}{' '}
              <span className="font-semibold text-indigo-800">{entity}</span>{' '}
              <span className="font-semibold text-muted">x{entries.length}</span>
            </p>
            <p className="text-xs text-muted mt-0.5">{range}</p>
          </div>
        </div>
        <button
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={`${actor} ${actionText} ${entity} x${entries.length}, ${range}`}
          className="flex-shrink-0 text-muted hover:text-accent-strong transition-colors"
        >
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </div>

      {expanded && (
        <ul className="mt-3 pt-3 border-t border-line-soft space-y-2" aria-label={`${entries.length} individual entries`}>
          {entries.map((entry) => (
            <li key={entry.id} className="space-y-1" data-testid="group-entry-row">
              <div className="text-xs font-medium text-ink">{formatTimeOnly(entry.timestamp)}</div>
              {entry.changes && entry.changes.length > 0 && <ChangeRows changes={entry.changes} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ShopActivitySection({ shopId }: { shopId: string }) {
  const [page, setPage] = useState(1);
  const [area, setArea] = useState<AreaFilter>('all');
  const pageSize = 20;

  const { data, isLoading, isError, error, isFetching, refetch } = useGetAuditEntriesQuery(
    { shopId: shopId, page, pageSize, ...(area !== 'all' ? { area } : {}) },
  );

  const entries = data?.entries ?? [];
  const groups = groupActivityEntries(entries);

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  if (isLoading) {
    return <LoadingScreen title="Loading activity" subtitle="Fetching the latest audit trail for this shop." />;
  }

  return (
    <div>
      <div className="mb-[18px] flex items-center justify-between gap-4 flex-wrap">
        <h3 className="text-lg font-semibold text-ink">Activity Log</h3>

        {/* Area filter (server-side) */}
        <select
          value={area}
          aria-label="Activity area"
          onChange={(e) => { setArea(e.target.value as AreaFilter); setPage(1); }}
          className="text-sm border border-line rounded-[10px] bg-white backdrop-blur px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent"
        >
          {AREA_FILTERS.map((a) => (
            <option key={a} value={a}>{AREA_LABELS[a]}</option>
          ))}
        </select>
      </div>

      {isError && (
        <ErrorCard resource="the activity log" error={error} onRetry={() => refetch()} retrying={isFetching} />
      )}

      {!isError && entries.length === 0 && (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-muted">
          No activity entries found.
        </div>
      )}

      {!isError && entries.length > 0 && (
        <div className="space-y-3">
          {groups.map((group) => {
            const first = group.entries[0];
            const key = `${first.actorType}:${first.actorId}`;
            const actorLabel = data?.actorLabels[key]?.label ?? first.actorId;
            const actorDeleted = data?.actorLabels[key]?.deleted;
            return group.entries.length === 1 ? (
              <AuditEntryCard key={first.id} entry={first} actorLabel={actorLabel} actorDeleted={actorDeleted} />
            ) : (
              <AuditEntryGroupCard key={first.id} entries={group.entries} actorLabel={actorLabel} actorDeleted={actorDeleted} />
            );
          })}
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
