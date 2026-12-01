import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { shopPanelPath } from '../features/shops/shopPanelRoute';
import { ArrowRight, TriangleAlert } from 'lucide-react';
import { usePageTitle } from '../features/layout/usePageTitle';
import {
  useExecuteListCoverImageLibraryForPlatformQuery,
  useGetDashboardAttentionQuery,
  useGetPlatformLegalIdentityQuery,
  useGetPlatformSupportEmailQuery,
  useGetRejectionWatchQuery,
  useGetShopsQuery,
  useListContentReportsQuery,
} from '../services/api';
import type { ShopSummaryDto } from '../services/api';
import {
  formatLegalDueSoonLabel,
  formatNearOrderLimitSubtext,
  formatPaymentFailedSubtext,
  isLegalIdentityIncomplete,
  joinNames,
  pluralize,
  selectAutoPaused,
  selectChangeRequests,
  selectDeclineWatchCount,
  selectLegalDueSoon,
  selectLegalOverdue,
  selectOldestReportAge,
  selectRestaurantCounts,
} from './dashboard';

interface AttentionRow {
  key: string;
  label: string;
  isError: boolean;
  count: number;
  subtext?: ReactNode;
  linkLabel: string;
  to: string;
}

function AttentionCard({ rows, loading }: { rows: AttentionRow[]; loading: boolean }) {
  const anyError = rows.some((r) => r.isError);
  const visible = rows.filter((r) => r.isError || r.count > 0);
  return (
    <div className="glass-card rounded-2xl border border-line bg-white p-4">
      <h2 className="text-sm font-semibold text-ink mb-3">Needs your attention</h2>
      {loading ? (
        <div data-testid="attention-skeleton" className="space-y-3 animate-pulse">
          <div className="h-8 bg-gray-100 rounded" />
          <div className="h-8 bg-gray-100 rounded" />
          <div className="h-8 bg-gray-100 rounded" />
        </div>
      ) : visible.length === 0 && !anyError ? (
        <p className="text-sm text-muted text-center py-6">Nothing needs your attention</p>
      ) : (
        <ul className="divide-y divide-line-soft">
          {visible.map((r) => (
            <li key={r.key} className="flex items-center gap-3 py-2">
              {!r.isError && (
                <span className="min-w-6 text-center text-sm font-semibold text-amber-700">{r.count}</span>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-ink">{r.label}</p>
                {!r.isError && r.subtext && (
                  <p className="text-xs text-muted [overflow-wrap:anywhere]">{r.subtext}</p>
                )}
              </div>
              {r.isError ? (
                <span className="text-xs text-red-700">Could not load</span>
              ) : (
                <Link
                  to={r.to}
                  className="inline-flex items-center gap-1 min-h-8 text-sm text-accent hover:text-accent-strong"
                >
                  {r.linkLabel}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RestaurantsCard({ shops, loading }: { shops: ShopSummaryDto[]; loading: boolean }) {
  const counts = selectRestaurantCounts(shops);
  const chips = [
    { label: 'Online', value: counts.online },
    { label: 'Offline', value: counts.offline },
    { label: 'New in last 30 days', value: counts.newLast30Days },
  ];
  return (
    <div className="glass-card rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-ink">Restaurants</h2>
        <Link
          to="/shops"
          className="inline-flex items-center gap-1 min-h-8 text-sm text-accent hover:text-accent-strong"
        >
          View all
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
      <div className="flex gap-3">
        {chips.map((c) => (
          <div key={c.label} className="flex-1">
            <p className="text-xl font-semibold text-ink">{loading ? '—' : c.value}</p>
            <p className="text-xs text-muted">{c.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function SetupGapsCard() {
  const cover = useExecuteListCoverImageLibraryForPlatformQuery();
  const email = useGetPlatformSupportEmailQuery();
  const legal = useGetPlatformLegalIdentityQuery();
  if (cover.isLoading || email.isLoading || legal.isLoading) return null;

  const gaps: { label: string; linkLabel: string; to: string }[] = [];
  if (!cover.isError && cover.data && cover.data.defaultImageId == null) {
    gaps.push({ label: 'No default cover image', linkLabel: 'Add', to: '/cover-images' });
  }
  if (!email.isError && email.data && (email.data.supportEmail ?? '').trim() === '') {
    gaps.push({ label: 'Support email not set', linkLabel: 'Set', to: '/settings' });
  }
  if (!legal.isError && legal.data && isLegalIdentityIncomplete(legal.data)) {
    gaps.push({ label: 'Legal details incomplete', linkLabel: 'Complete', to: '/platform-legal' });
  }
  if (gaps.length === 0) return null;

  return (
    <div className="glass-card rounded-2xl border border-line bg-white p-4">
      <h2 className="text-sm font-semibold text-ink mb-3">Finish your setup</h2>
      <ul className="divide-y divide-line-soft">
        {gaps.map((g) => (
          <li key={g.to} className="flex items-center gap-3 py-2">
            <span className="flex-1 text-sm font-medium text-ink">{g.label}</span>
            <Link
              to={g.to}
              className="inline-flex items-center gap-1 min-h-8 text-sm text-accent hover:text-accent-strong"
            >
              {g.linkLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DashboardPage() {
  usePageTitle('Dashboard');
  const shopsQ = useGetShopsQuery();
  const reportsQ = useListContentReportsQuery({ status: 'received', pageSize: 500 });
  const watchQ = useGetRejectionWatchQuery();
  const attnQ = useGetDashboardAttentionQuery();

  const shops = shopsQ.data?.shops ?? [];
  const changes = selectChangeRequests(shops);
  const legalOverdue = selectLegalOverdue(shops);
  const legalDueSoon = selectLegalDueSoon(shops);
  const autoPaused = selectAutoPaused(shops);
  const reportCount = (reportsQ.data ?? []).filter((r) => r.status === 'received').length;
  const oldestReportAge = selectOldestReportAge(reportsQ.data ?? []);
  const declineCount = selectDeclineWatchCount(watchQ.data?.shops ?? []);
  const nearLimit = attnQ.data?.nearOrderLimit ?? [];
  const paymentFailed = attnQ.data?.paymentFailed ?? [];
  const cardNotReady = attnQ.data?.cardPaymentsNotReady ?? [];

  const rows: AttentionRow[] = [
    {
      key: 'changes',
      label: `${pluralize(changes.count, 'change request')} waiting`,
      isError: shopsQ.isError,
      count: changes.count,
      subtext: joinNames(changes.items.map((i) => i.label)),
      linkLabel: 'Review',
      to: '/name-change-requests',
    },
    {
      key: 'legal-overdue',
      label: `${pluralize(legalOverdue.count, 'restaurant has', 'restaurants have')} documents overdue`,
      isError: shopsQ.isError,
      count: legalOverdue.count,
      subtext: joinNames(legalOverdue.names),
      linkLabel: 'Open',
      to: '/shops?legal=overdue',
    },
    {
      key: 'legal-due-soon',
      label: formatLegalDueSoonLabel(legalDueSoon.count, legalDueSoon.earliestDate),
      isError: shopsQ.isError,
      count: legalDueSoon.count,
      subtext: joinNames(legalDueSoon.names),
      linkLabel: 'Open',
      to: '/shops?legal=open&status=running',
    },
    {
      key: 'reports',
      label: `${pluralize(reportCount, 'content report')} open`,
      isError: reportsQ.isError,
      count: reportCount,
      subtext: oldestReportAge ? (
        <span className={oldestReportAge.overdue ? 'inline-flex items-center gap-1 text-red-700 font-medium' : undefined}>
          {oldestReportAge.overdue && <TriangleAlert className="w-3 h-3 shrink-0" aria-hidden="true" />}
          {oldestReportAge.label}
        </span>
      ) : undefined,
      linkLabel: 'Open',
      to: '/content-reports',
    },
    {
      key: 'decline',
      label: `${pluralize(declineCount, 'restaurant')} on Decline watch`,
      isError: watchQ.isError,
      count: declineCount,
      linkLabel: 'Open',
      to: '/rejection-watch',
    },
    {
      key: 'limit',
      label: `${pluralize(nearLimit.length, 'restaurant')} near order limit`,
      isError: attnQ.isError,
      count: nearLimit.length,
      subtext: joinNames(nearLimit.map(formatNearOrderLimitSubtext)),
      linkLabel: 'Usage',
      to: shopPanelPath(nearLimit[0]?.shopId ?? '', 'usage'),
    },
    {
      key: 'autopaused',
      label: `${pluralize(autoPaused.count, 'restaurant')} auto-paused after missed orders`,
      isError: shopsQ.isError,
      count: autoPaused.count,
      subtext: joinNames(autoPaused.names),
      linkLabel: 'Open',
      to: '/shops',
    },
    {
      key: 'payment',
      label: `${pluralize(paymentFailed.length, 'restaurant')} with subscription payment failed`,
      isError: attnQ.isError,
      count: paymentFailed.length,
      subtext: joinNames(paymentFailed.map(formatPaymentFailedSubtext)),
      linkLabel: 'Open',
      to: shopPanelPath(paymentFailed[0]?.shopId ?? '', 'subscription'),
    },
    {
      key: 'card',
      label: `${pluralize(cardNotReady.length, 'restaurant')} with card payments not working`,
      isError: attnQ.isError,
      count: cardNotReady.length,
      subtext: joinNames(cardNotReady.map((r) => r.name)),
      linkLabel: 'Open',
      to: '/shops',
    },
  ];

  const attentionLoading =
    shopsQ.isLoading || reportsQ.isLoading || watchQ.isLoading || attnQ.isLoading;

  return (
    <div>
      <div className="mb-[18px]">
        <div className="text-[13px] text-muted">Platform</div>
        <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Dashboard</h1>
        <p className="mt-1 text-sm text-muted">Items needing attention, restaurant counts and setup gaps across the platform.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr] gap-4 items-start">
        <AttentionCard rows={rows} loading={attentionLoading} />
        <div className="flex flex-col gap-4">
          <RestaurantsCard shops={shops} loading={shopsQ.isLoading} />
          <SetupGapsCard />
        </div>
      </div>
    </div>
  );
}
