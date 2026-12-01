import { useEffect, useRef } from 'react';
import { useGetShopUsageQuery, useReconcileShopUsageMutation } from '../../services/api';
import { LoadingScreen } from '../../components/ui/LoadingScreen';
import { formatDateTime, formatPeriodLabel } from '../../utils/date';
import { RejectionFlagBadges } from '../../components/RejectionFlagBadges';
import { WriteOnly } from '../../auth/WriteOnly';
import { ShopLoadErrorState } from '../../components/ShopLoadErrorState';

export function ShopUsageSection({ shopId }: { shopId: string }) {
  const { data, isLoading, isError, error } = useGetShopUsageQuery({ shopId: shopId });
  const [reconcile, { isLoading: isReconciling, data: reconcileData, isError: reconcileFailed }] = useReconcileShopUsageMutation();
  // The shop already auto-reconciled for this mount (a ref survives StrictMode's second effect run).
  const autoReconciled = useRef<string | null>(null);

  // Self-heal a stale "Last Reconciled": reconcile once per shop when the section opens.
  useEffect(() => {
    if (autoReconciled.current === shopId || isLoading || isError || !data) return;
    autoReconciled.current = shopId;
    reconcile({ shopId });
  }, [shopId, isLoading, isError, data, reconcile]);

  if (isLoading) return <LoadingScreen title="Loading usage" subtitle="Fetching usage counters and reconciliation status." />;
  const status = typeof (error as { status?: unknown })?.status === 'number' ? (error as { status: number }).status : undefined;
  if (isError || !data) return <ShopLoadErrorState status={status} resource="usage" />;

  const rejections = data.rejections;
  const usage = reconcileData?.usage ?? data.usage;
  const ordersPerMonthLimit = data.ordersPerMonthLimit;
  const unlimited = ordersPerMonthLimit === null || ordersPerMonthLimit < 0;
  const count = usage.acceptedOrderCount;
  const statusLine = data.orderLimit.limitReached
    ? 'Ordering paused: monthly limit reached'
    : unlimited
      ? 'Taking orders · no limit'
      : `Taking orders · ${Math.max(0, ordersPerMonthLimit - count)} left before ordering pauses`;

  return (
    <div>
      <div className="glass-card rounded-2xl border border-line bg-white p-5 space-y-3">
        <p className="text-sm font-medium text-gray-600">Orders this month ({formatPeriodLabel(usage.periodKey)})</p>

        <div>
          <p className="text-4xl font-semibold text-ink">
            {count}
            {!unlimited && <span className="text-lg font-normal text-muted"> / {ordersPerMonthLimit}</span>}
          </p>
          <p className="text-sm text-gray-700 mt-1">{statusLine}</p>
          <p className="text-xs mt-1">
            {reconcileFailed ? (
              <span className="text-amber-700">Couldn't recount — showing the last known count.</span>
            ) : (
              <span className="text-muted">
                {reconcileData
                  ? 'Counted just now'
                  : usage.lastReconciled
                    ? `Counted ${formatDateTime(usage.lastReconciled)}`
                    : 'Not counted yet'}
              </span>
            )}
            <WriteOnly>
              <button
                onClick={() => reconcile({ shopId: shopId })}
                disabled={isReconciling}
                className="ml-2 text-accent hover:underline disabled:opacity-50"
              >
                {isReconciling ? 'Recounting…' : 'Recount'}
              </button>
            </WriteOnly>
          </p>
        </div>

        <div className="border-t border-line pt-3 space-y-2">
          <p className="text-sm text-gray-700">
            {rejections.recentRejections} declines in the last 7 days
            {rejections.rate !== null &&
              ` · ${Math.round(rejections.rate * 100)}% decline rate (last ${rejections.windowDays} days)`}
          </p>
          <RejectionFlagBadges flags={rejections.flags} recentRejections={rejections.recentRejections} />
        </div>
      </div>
    </div>
  );
}
