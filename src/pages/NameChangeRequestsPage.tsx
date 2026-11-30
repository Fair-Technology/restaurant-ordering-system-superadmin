import { usePageTitle } from '../features/layout/usePageTitle';
import { useState } from 'react';
import {
  useGetShopsQuery,
  useApproveShopNameChangeMutation,
  useRejectShopNameChangeMutation,
  useApproveShopAddressChangeMutation,
  useRejectShopAddressChangeMutation,
} from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import { formatDate } from '../utils/date';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { WriteOnly } from '../auth/WriteOnly';

type AddressLike = { street?: string; city?: string; state?: string; postcode?: string; country?: string };

/** The requester as a person-readable label; the raw user id is never shown. */
function requestedByText(req: { requestedByLabel?: string }): string {
  return req.requestedByLabel || 'Deleted account';
}

function formatAddress(a: AddressLike): string {
  return [a.street, [a.postcode, a.city].filter(Boolean).join(' '), a.state, a.country].filter(Boolean).join(', ');
}

export function NameChangeRequestsPage() {
  usePageTitle('Change Requests');
  const { data: shopsData, isLoading, isError } = useGetShopsQuery();
  const [approveShopNameChange] = useApproveShopNameChangeMutation();
  const [rejectShopNameChange] = useRejectShopNameChangeMutation();
  const [actionError, setActionError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [approveShopAddressChange] = useApproveShopAddressChangeMutation();
  const [rejectShopAddressChange] = useRejectShopAddressChangeMutation();
  const [addressActionError, setAddressActionError] = useState<string | null>(null);
  const [addressProcessingId, setAddressProcessingId] = useState<string | null>(null);

  const pending = (shopsData?.shops ?? []).filter((s) => s.pendingNameChange != null);

  const handleApprove = async (shopId: string) => {
    setProcessingId(shopId);
    setActionError(null);
    try {
      await approveShopNameChange({ shopId }).unwrap();
    } catch (err) {
      setActionError(apiErrorMessage(err, 'Failed to approve name change'));
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (shopId: string) => {
    setProcessingId(shopId);
    setActionError(null);
    try {
      await rejectShopNameChange({ shopId }).unwrap();
    } catch (err) {
      setActionError(apiErrorMessage(err, 'Failed to reject name change'));
    } finally {
      setProcessingId(null);
    }
  };

  const pendingAddress = (shopsData?.shops ?? []).filter((s) => s.pendingAddressChange != null);

  const handleAddressApprove = async (shopId: string) => {
    setAddressProcessingId(shopId);
    setAddressActionError(null);
    try {
      await approveShopAddressChange({ shopId }).unwrap();
    } catch (err) {
      setAddressActionError(apiErrorMessage(err, 'Failed to approve address change'));
    } finally {
      setAddressProcessingId(null);
    }
  };

  const handleAddressReject = async (shopId: string) => {
    setAddressProcessingId(shopId);
    setAddressActionError(null);
    try {
      await rejectShopAddressChange({ shopId }).unwrap();
    } catch (err) {
      setAddressActionError(apiErrorMessage(err, 'Failed to reject address change'));
    } finally {
      setAddressProcessingId(null);
    }
  };

  if (isLoading) {
    return <LoadingScreen title="Loading requests" subtitle="Fetching pending shop name changes." />;
  }

  const bothEmpty = pending.length === 0 && pendingAddress.length === 0;

  return (
    <div>
      <h1 className="text-2xl font-semibold text-indigo-900 mb-4">Change requests</h1>

      {isError && (
        <div className="glass-card p-12 text-center text-sm text-red-500">
          Failed to load shops. Please try again.
        </div>
      )}

      {!isError && bothEmpty && <p className="text-sm text-gray-500">No requests waiting.</p>}

      {!isError && !bothEmpty && (
        <section>
          <h2 className="text-sm font-medium text-gray-700">Name</h2>
          {pending.length > 0 ? (
            <p className="text-xs text-gray-500 mt-0.5 mb-2">
              {`${pending.length} pending request${pending.length !== 1 ? 's' : ''}`}
            </p>
          ) : (
            <p className="text-sm text-gray-500 mt-0.5">No name changes waiting.</p>
          )}
        </section>
      )}

      {!isError && pending.length > 0 && (
        <div className="glass-card overflow-hidden">
          {actionError && (
            <div className="px-6 py-3 bg-red-50 border-b border-red-100 text-sm text-red-600">
              {actionError}
            </div>
          )}
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/30">
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Current Name
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Requested Name
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  Requested By
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  Requested At
                </th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/20">
              {pending.map((shop) => {
                const req = shop.pendingNameChange!;
                const isProcessing = processingId === shop.id;
                return (
                  <tr key={shop.id} className="hover:bg-white/20 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-900">{shop.name}</td>
                    <td className="px-6 py-4">
                      <span className="font-medium text-indigo-700">{req.requestedName}</span>
                      <p className="text-xs text-gray-400 font-mono mt-0.5">{req.requestedSlug}</p>
                    </td>
                    <td className="px-6 py-4 hidden md:table-cell">
                      <span className="text-gray-700">{requestedByText(req)}</span>
                    </td>
                    <td className="px-6 py-4 text-gray-500 hidden lg:table-cell">
                      {formatDate(req.requestedAt)}
                    </td>
                    <td className="px-6 py-4">
                      <WriteOnly>
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          onClick={() => handleApprove(shop.id)}
                          disabled={isProcessing}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleReject(shop.id)}
                          disabled={isProcessing}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors"
                        >
                          Reject
                        </button>
                      </div>
                      </WriteOnly>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!isError && !bothEmpty && (
        <section className="mt-6">
          <h2 className="text-sm font-medium text-gray-700">Address</h2>
          {pendingAddress.length > 0 ? (
            <p className="text-xs text-gray-500 mt-0.5 mb-2">
              {`${pendingAddress.length} pending request${pendingAddress.length !== 1 ? 's' : ''}`}
            </p>
          ) : (
            <p className="text-sm text-gray-500 mt-0.5">No address changes waiting.</p>
          )}
        </section>
      )}

      {!isError && pendingAddress.length > 0 && (
        <div className="glass-card overflow-hidden">
          {addressActionError && (
            <div className="px-6 py-3 bg-red-50 border-b border-red-100 text-sm text-red-600">
              {addressActionError}
            </div>
          )}
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/30">
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Current Address
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Requested Address
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  Requested By
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  Requested At
                </th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/20">
              {pendingAddress.map((shop) => {
                const req = shop.pendingAddressChange!;
                const isProcessing = addressProcessingId === shop.id;
                return (
                  <tr key={shop.id} className="hover:bg-white/20 transition-colors">
                    <td className="px-6 py-4">
                      <p className="text-xs text-gray-400 mb-0.5">{shop.name}</p>
                      <span className="text-gray-900">{formatAddress(shop.address)}</span>
                    </td>
                    <td className="px-6 py-4 font-medium text-indigo-700">
                      {formatAddress(req.requestedAddress)}
                    </td>
                    <td className="px-6 py-4 hidden md:table-cell">
                      <span className="text-gray-700">{requestedByText(req)}</span>
                    </td>
                    <td className="px-6 py-4 text-gray-500 hidden lg:table-cell">
                      {formatDate(req.requestedAt)}
                    </td>
                    <td className="px-6 py-4">
                      <WriteOnly>
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            onClick={() => handleAddressApprove(shop.id)}
                            disabled={isProcessing}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleAddressReject(shop.id)}
                            disabled={isProcessing}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors"
                          >
                            Reject
                          </button>
                        </div>
                      </WriteOnly>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
