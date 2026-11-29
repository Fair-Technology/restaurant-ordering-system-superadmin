import { useEffect, useRef, useState } from 'react';
import { usePageTitle } from '../features/layout/usePageTitle';
import { useParams, useNavigate } from 'react-router-dom';
import { useGetShopUsageQuery, useReconcileShopUsageMutation } from '../services/api';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { formatDateTime } from '../utils/date';
import { RejectionFlagBadges } from '../components/RejectionFlagBadges';
import { WriteOnly } from '../auth/WriteOnly';
import { ShopLoadErrorState } from '../components/ShopLoadErrorState';
import { useShopName } from './shop-name';

export function ShopUsagePage() {
  usePageTitle('Usage');
  const { shopId } = useParams<{ shopId: string }>();
  const shopName = useShopName(shopId);
  const navigate = useNavigate();
  const { data, isLoading, isError, error } = useGetShopUsageQuery({ shopId: shopId! });
  const [reconcile, { isLoading: isReconciling, data: reconcileData }] = useReconcileShopUsageMutation();
  const [manualReconcileClicked, setManualReconcileClicked] = useState(false);
  const autoReconciled = useRef(false);

  // Self-heal a stale "Last Reconciled": reconcile once per shop when the page loads.
  useEffect(() => {
    autoReconciled.current = false;
  }, [shopId]);
  useEffect(() => {
    if (autoReconciled.current || isLoading || isError || !data) return;
    autoReconciled.current = true;
    reconcile({ shopId: shopId! });
  }, [shopId, isLoading, isError, data, reconcile]);

  if (isLoading) return <LoadingScreen title="Loading usage" subtitle="Fetching usage counters and reconciliation status." />;
  const status = typeof (error as { status?: unknown })?.status === 'number' ? (error as { status: number }).status : undefined;
  if (isError || !data) return <ShopLoadErrorState status={status} resource="usage" />;

  const rejections = data.rejections;
  const usage = reconcileData?.usage ?? data.usage;
  const ordersPerMonthLimit = data.ordersPerMonthLimit;
  const limitLabel =
    ordersPerMonthLimit === null ? null : ordersPerMonthLimit === -1 ? '/ unlimited' : `/ ${ordersPerMonthLimit}`;

  return (
    <div>
      <div className="mb-6">
        <button
          onClick={() => navigate('/shops')}
          className="text-sm text-gray-500 hover:text-indigo-600 mb-2 inline-block transition-colors"
        >
          ← All Shops
        </button>
        <h1 className="text-2xl font-semibold text-indigo-900">Usage{shopName ? ` — ${shopName}` : ''}</h1>
      </div>

      <div className="glass-card p-6 space-y-5">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Counters</p>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Accepted orders — {usage.periodKey}</p>
            <p className="text-4xl font-semibold text-indigo-900">
              {usage.acceptedOrderCount}
              {limitLabel && <span className="text-lg font-normal text-gray-500"> {limitLabel}</span>}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Last Reconciled</p>
            <p className="text-sm text-gray-700">
              {usage.lastReconciled ? formatDateTime(usage.lastReconciled) : 'Never'}
            </p>
          </div>
        </div>

        <p className="text-sm text-gray-700">
          Warning level: {data.orderLimit.warningLevel}% ·{' '}
          {data.orderLimit.limitReached ? 'ordering paused' : 'taking orders'}
        </p>

        {manualReconcileClicked && reconcileData && (
          <p className="text-green-600 text-sm">
            Reconciled: counted {reconcileData.reconciledCount} accepted orders this month.
          </p>
        )}

        <WriteOnly>
          <button
            onClick={() => {
              setManualReconcileClicked(true);
              reconcile({ shopId: shopId! });
            }}
            disabled={isReconciling}
            className="border border-indigo-300 text-indigo-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-50 disabled:opacity-50 transition-colors"
          >
            {isReconciling ? 'Reconciling…' : 'Reconcile Now'}
          </button>
        </WriteOnly>
      </div>

      <div className="glass-card p-6 space-y-4 mt-4">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
          Declines (last {rejections.windowDays} days)
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Accepted</p>
            <p className="text-2xl font-semibold text-indigo-900">{rejections.accepted}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Declined by restaurant</p>
            <p className="text-2xl font-semibold text-indigo-900">{rejections.rejectedByRestaurant}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Decline rate</p>
            <p className="text-2xl font-semibold text-indigo-900">
              {rejections.rate === null ? '—' : `${Math.round(rejections.rate * 100)}%`}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Declines in last 7 days</p>
            <p className="text-2xl font-semibold text-indigo-900">{rejections.recentRejections}</p>
          </div>
        </div>
        <RejectionFlagBadges flags={rejections.flags} />
      </div>
    </div>
  );
}
