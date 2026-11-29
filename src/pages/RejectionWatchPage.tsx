import { useState } from 'react';
import { usePageTitle } from '../features/layout/usePageTitle';
import { Link } from 'react-router-dom';
import { useGetRejectionWatchQuery } from '../services/api';
import { ScrollableTableCard } from '../components/ui/ScrollableTableCard';
import { RejectionFlagBadges } from '../components/RejectionFlagBadges';

const SKELETON_ROWS = 5;
const EMPTY_TEXT = 'No restaurant needs watching';

function declinedText(rate: number | null) {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`;
}

function Bar({ className }: { className: string }) {
  return <div className={`h-4 rounded bg-gray-200 animate-pulse ${className}`} />;
}

function RejectionWatchSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading decline watch">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-indigo-900">Decline watch</h1>
        <p className="text-sm text-gray-500 mt-1">
          Restaurants that decline many orders, or decline several while close to their monthly limit.
        </p>
      </div>

      <div className="hidden sm:block">
        <ScrollableTableCard>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 uppercase tracking-wide">
                <th className="px-4 py-3">Restaurant</th>
                <th className="px-4 py-3">Orders this month</th>
                <th className="px-4 py-3">Declined</th>
                <th className="px-4 py-3">Why</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: SKELETON_ROWS }, (_, i) => (
                <tr key={i} className="border-t border-white/30">
                  <td className="px-4 py-3"><Bar className="w-40" /></td>
                  <td className="px-4 py-3"><Bar className="w-16" /></td>
                  <td className="px-4 py-3"><Bar className="w-28" /></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <div className="h-5 w-14 rounded-full bg-gray-200 animate-pulse" />
                      <div className="h-5 w-10 rounded-full bg-gray-200 animate-pulse" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollableTableCard>
      </div>
      <ul className="sm:hidden space-y-3">
        {Array.from({ length: SKELETON_ROWS }, (_, i) => (
          <li key={i} className="glass-card p-4 space-y-2">
            <Bar className="w-40" />
            <Bar className="w-24" />
            <Bar className="w-32" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RejectionWatchPage() {
  usePageTitle('Decline Watch');
  const { data, isLoading, isError } = useGetRejectionWatchQuery();
  const [showAll, setShowAll] = useState(false);

  if (isLoading) return <RejectionWatchSkeleton />;
  if (isError || !data) return (
    <div className="glass-card p-12 text-center text-sm text-red-500">Failed to load the decline watch.</div>
  );

  const rows = showAll ? data.shops : data.shops.filter((row) => row.rejections.flags.length > 0);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-indigo-900">Decline watch</h1>
          <p className="text-sm text-gray-500 mt-1">
            Restaurants that decline many orders, or decline several while close to their monthly limit.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={showAll}
            onChange={(e) => setShowAll(e.target.checked)}
          />
          Show all
        </label>
      </div>

      <div className="hidden sm:block">
        <ScrollableTableCard>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 uppercase tracking-wide">
                <th className="px-4 py-3">Restaurant</th>
                <th className="px-4 py-3">Orders this month</th>
                <th className="px-4 py-3">Declined</th>
                <th className="px-4 py-3">Why</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.shopId} className="border-t border-white/30">
                  <td className="px-4 py-3">
                    <Link to={`/shops/${row.shopId}/usage`} className="text-indigo-700 hover:underline">
                      {row.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    {row.orderLimit.acceptedOrderCount} / {row.orderLimit.limit ?? 'unlimited'}
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    {declinedText(row.rejections.rate)}
                    <span className="text-gray-400"> ({row.rejections.rejectedByRestaurant} declined)</span>
                  </td>
                  <td className="px-4 py-3"><RejectionFlagBadges flags={row.rejections.flags} recentRejections={row.rejections.recentRejections} /></td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-400">{EMPTY_TEXT}</td></tr>
              )}
            </tbody>
          </table>
        </ScrollableTableCard>
      </div>

      <ul className="sm:hidden space-y-3" data-testid="rejection-watch-cards">
        {rows.map((row) => (
          <li key={row.shopId} className="glass-card p-4 space-y-1.5 text-sm">
            <Link to={`/shops/${row.shopId}/usage`} className="font-medium text-indigo-700 hover:underline break-words">
              {row.name}
            </Link>
            <div className="text-gray-700">
              <span className="text-gray-400">Orders this month: </span>
              {row.orderLimit.acceptedOrderCount} / {row.orderLimit.limit ?? 'unlimited'}
            </div>
            <div className="text-gray-700">
              <span className="text-gray-400">Declined: </span>
              {declinedText(row.rejections.rate)}
              <span className="text-gray-400"> ({row.rejections.rejectedByRestaurant} declined)</span>
            </div>
            <RejectionFlagBadges flags={row.rejections.flags} recentRejections={row.rejections.recentRejections} />
          </li>
        ))}
        {rows.length === 0 && (
          <li className="glass-card p-6 text-center text-sm text-gray-400">{EMPTY_TEXT}</li>
        )}
      </ul>
    </div>
  );
}
