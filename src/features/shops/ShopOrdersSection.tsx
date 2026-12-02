import { useState } from 'react';
import { useGetOrdersByShopQuery } from '../../services/api';
import { ChevronLeft as Prev, ChevronRight as Next } from 'lucide-react';
import { LoadingScreen } from '../../components/ui/LoadingScreen';
import { ErrorCard } from '../../components/ui/ErrorCard';
import { formatOrderTotal } from '../../utils/money';
import { formatDate } from '../../utils/date';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';

const STATUS_LABELS: Record<string, string> = {
  PLACED: 'Placed',
  ACCEPTED: 'Accepted',
  IN_PREPARATION: 'In preparation',
  READY: 'Ready',
  OUT_FOR_DELIVERY: 'Out for delivery',
  COMPLETED: 'Completed',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
};

function statusBadgeVariant(displayState: string): BadgeVariant {
  switch (displayState) {
    case 'PLACED':
    case 'ACCEPTED':
      return 'info';
    case 'IN_PREPARATION':
      return 'warning';
    case 'READY':
    case 'OUT_FOR_DELIVERY':
    case 'COMPLETED':
      return 'success';
    case 'REJECTED':
    case 'CANCELLED':
      return 'danger';
    default:
      return 'neutral';
  }
}

const PAGE_SIZE = 20;

export function ShopOrdersSection({ shopId }: { shopId: string }) {
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, isFetching, refetch } = useGetOrdersByShopQuery({ shopId, page, pageSize: PAGE_SIZE });

  const totalPages = data ? Math.ceil(data.total / data.pageSize) : 1;

  if (isLoading) {
    return <LoadingScreen title="Loading orders" subtitle="Fetching recent orders for this shop." />;
  }

  return (
    <div>
      {data && <p className="mb-4 text-sm text-muted">{data.total} orders total</p>}

      {isError && (
        <ErrorCard resource="orders" error={error} onRetry={() => refetch()} retrying={isFetching} />
      )}

      {!isError && data?.orders.length === 0 && (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-muted">
          No orders found for this shop.
        </div>
      )}

      {!isError && data && data.orders.length > 0 && (
        <>
          <div className="glass-card rounded-2xl border border-line bg-white overflow-hidden mb-4">
            <ul className="sm:hidden divide-y divide-line-soft" data-testid="orders-mobile-list">
              {data.orders.map((order) => (
                <li key={order.id} className="px-4 py-3 text-xs text-muted">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-sm text-ink break-all">{order.orderRef}</span>
                    <Badge variant={statusBadgeVariant(order.displayState)} className="shrink-0">
                      {STATUS_LABELS[order.displayState] ?? order.displayState}
                    </Badge>
                  </div>
                  <p>Customer: <span className="text-gray-700">{order.customerName?.trim() ? order.customerName : 'Guest'}</span></p>
                  <p>Total: <span className="text-gray-700">{formatOrderTotal(order)}</span></p>
                  <p>Date: <span className="text-gray-700">{formatDate(order.createdAt)}</span></p>
                </li>
              ))}
            </ul>
            <div className="hidden sm:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line-soft">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                    Order Ref
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                    Status
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden md:table-cell">
                    Customer
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden sm:table-cell">
                    Total
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden lg:table-cell">
                    Date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {data.orders.map((order) => (
                  <tr key={order.id} className="hover:bg-cream transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-ink">{order.orderRef}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(order.displayState)}>
                        {STATUS_LABELS[order.displayState] ?? order.displayState}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-gray-600 hidden md:table-cell">
                      {order.customerName?.trim() ? order.customerName : 'Guest'}
                    </td>
                    <td className="px-4 py-3 text-gray-600 hidden sm:table-cell">
                      {formatOrderTotal(order)}
                    </td>
                    <td className="px-4 py-3 text-muted hidden lg:table-cell">
                      {formatDate(order.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-muted">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-line bg-white hover:bg-cream disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <Prev className="w-4 h-4" />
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
                <Next className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
