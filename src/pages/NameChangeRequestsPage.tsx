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
import { SidePanel } from '../components/ui/SidePanel';
import { PanelShell, type PanelSection } from '../components/ui/PanelShell';

type ChangeSection = 'name' | 'address';
const CLOSE_LABEL = 'Close change request panel';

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

  // Which shop's panel is open, and on which request type. Plain state: nothing here needs a URL.
  const [open, setOpen] = useState<{ shopId: string; section: ChangeSection } | null>(null);
  const [triggerEl, setTriggerEl] = useState<HTMLElement | null>(null);
  const openPanel = (shopId: string, section: ChangeSection, trigger: HTMLElement) => {
    setTriggerEl(trigger);
    setActionError(null);
    setAddressActionError(null);
    setOpen({ shopId, section });
  };
  const closePanel = () => setOpen(null);

  const pending = (shopsData?.shops ?? []).filter((s) => s.pendingNameChange != null);

  const handleApprove = async (shopId: string) => {
    setProcessingId(shopId);
    setActionError(null);
    try {
      await approveShopNameChange({ shopId }).unwrap();
      setOpen((o) => (o?.shopId === shopId ? null : o));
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
      setOpen((o) => (o?.shopId === shopId ? null : o));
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
      setOpen((o) => (o?.shopId === shopId ? null : o));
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
      setOpen((o) => (o?.shopId === shopId ? null : o));
    } catch (err) {
      setAddressActionError(apiErrorMessage(err, 'Failed to reject address change'));
    } finally {
      setAddressProcessingId(null);
    }
  };

  // The panel follows the live list: once a request is approved/rejected it drops out of its section,
  // and when the shop has none left the panel is gone (the handlers also close it on success).
  const openShop = open ? (shopsData?.shops ?? []).find((x) => x.id === open.shopId) : undefined;
  const openKinds: ChangeSection[] = openShop
    ? [...(openShop.pendingNameChange ? (['name'] as const) : []), ...(openShop.pendingAddressChange ? (['address'] as const) : [])]
    : [];
  const panelSection: ChangeSection = open && openKinds.includes(open.section) ? open.section : (openKinds[0] ?? 'name');

  if (isLoading) {
    return <LoadingScreen title="Loading requests" subtitle="Fetching pending shop name changes." />;
  }

  const bothEmpty = pending.length === 0 && pendingAddress.length === 0;

  return (
    <div>
      <div className="text-[13px] text-muted">Restaurants</div>
      <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Change requests</h1>

      {isError && (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-red-500">
          Failed to load shops. Please try again.
        </div>
      )}

      {!isError && bothEmpty && <p className="text-sm text-muted">No requests waiting.</p>}

      {!isError && !bothEmpty && (
        <section>
          <h2 className="text-sm font-medium text-gray-700">Name</h2>
          {pending.length > 0 ? (
            <p className="text-xs text-muted mt-0.5 mb-2">
              {`${pending.length} pending request${pending.length !== 1 ? 's' : ''}`}
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">No name changes waiting.</p>
          )}
        </section>
      )}

      {!isError && pending.length > 0 && (
        <div className="glass-card rounded-2xl border border-line bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line-soft">
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Current Name
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Requested Name
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden md:table-cell">
                  Requested By
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden lg:table-cell">
                  Requested At
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {pending.map((shop) => {
                const req = shop.pendingNameChange!;
                return (
                  <tr
                    key={shop.id}
                    tabIndex={0}
                    aria-label={`Open name change request for ${shop.name}`}
                    onClick={(event) => openPanel(shop.id, 'name', event.currentTarget)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openPanel(shop.id, 'name', event.currentTarget);
                      }
                    }}
                    className="cursor-pointer hover:bg-cream transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <td className="px-4 py-3 font-medium text-ink">{shop.name}</td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-indigo-700">{req.requestedName}</span>
                      <p className="text-xs text-muted font-mono mt-0.5">{req.requestedSlug}</p>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-gray-700">{requestedByText(req)}</span>
                    </td>
                    <td className="px-4 py-3 text-muted hidden lg:table-cell">
                      {formatDate(req.requestedAt)}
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
            <p className="text-xs text-muted mt-0.5 mb-2">
              {`${pendingAddress.length} pending request${pendingAddress.length !== 1 ? 's' : ''}`}
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">No address changes waiting.</p>
          )}
        </section>
      )}

      {!isError && pendingAddress.length > 0 && (
        <div className="glass-card rounded-2xl border border-line bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line-soft">
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Current Address
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Requested Address
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden md:table-cell">
                  Requested By
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden lg:table-cell">
                  Requested At
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {pendingAddress.map((shop) => {
                const req = shop.pendingAddressChange!;
                return (
                  <tr
                    key={shop.id}
                    tabIndex={0}
                    aria-label={`Open address change request for ${shop.name}`}
                    onClick={(event) => openPanel(shop.id, 'address', event.currentTarget)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openPanel(shop.id, 'address', event.currentTarget);
                      }
                    }}
                    className="cursor-pointer hover:bg-cream transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <td className="px-4 py-3">
                      <p className="text-xs text-muted mb-0.5">{shop.name}</p>
                      <span className="text-ink">{formatAddress(shop.address)}</span>
                    </td>
                    <td className="px-4 py-3 font-medium text-indigo-700">
                      {formatAddress(req.requestedAddress)}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-gray-700">{requestedByText(req)}</span>
                    </td>
                    <td className="px-4 py-3 text-muted hidden lg:table-cell">
                      {formatDate(req.requestedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {openShop && openKinds.length > 0 && (
        <ChangeRequestPanel
          key={openShop.id}
          shop={openShop}
          section={panelSection}
          onSectionChange={(section) => setOpen({ shopId: openShop.id, section })}
          onClose={closePanel}
          restoreFocusTo={triggerEl}
          nameState={{ error: actionError, processing: processingId === openShop.id, approve: handleApprove, reject: handleReject }}
          addressState={{ error: addressActionError, processing: addressProcessingId === openShop.id, approve: handleAddressApprove, reject: handleAddressReject }}
        />
      )}
    </div>
  );
}

interface DecisionState {
  error: string | null;
  processing: boolean;
  approve: (shopId: string) => void;
  reject: (shopId: string) => void;
}

type PanelShop = NonNullable<ReturnType<typeof useGetShopsQuery>['data']>['shops'][number];

interface ChangeRequestPanelProps {
  shop: PanelShop;
  section: ChangeSection;
  onSectionChange: (section: ChangeSection) => void;
  onClose: () => void;
  restoreFocusTo: HTMLElement | null;
  nameState: DecisionState;
  addressState: DecisionState;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="w-32 flex-shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{children}</dd>
    </div>
  );
}

function DecisionButtons({ state, shopId }: { state: DecisionState; shopId: string }) {
  return (
    <>
      {state.error && (
        <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
          {state.error}
        </div>
      )}
      <WriteOnly>
        <div className="flex items-center gap-2">
          <button
            onClick={() => state.approve(shopId)}
            disabled={state.processing}
            className="px-4 py-2 text-sm font-medium rounded-full bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
          >
            Approve
          </button>
          <button
            onClick={() => state.reject(shopId)}
            disabled={state.processing}
            className="px-4 py-2 text-sm font-medium rounded-full bg-white border border-line text-gray-700 hover:bg-cream disabled:opacity-50 transition-colors"
          >
            Reject
          </button>
        </div>
      </WriteOnly>
    </>
  );
}

/** Side panel for one shop's pending request(s). Tabs appear only when it has both a name and an address request. */
function ChangeRequestPanel({ shop, section, onSectionChange, onClose, restoreFocusTo, nameState, addressState }: ChangeRequestPanelProps) {
  const nameReq = shop.pendingNameChange;
  const addrReq = shop.pendingAddressChange;
  const sections: PanelSection<ChangeSection>[] =
    nameReq && addrReq
      ? [
          { key: 'name', label: 'Name', status: { text: 'Pending', tone: 'warn' } },
          { key: 'address', label: 'Address', status: { text: 'Pending', tone: 'warn' } },
        ]
      : [];
  return (
    <SidePanel label="Change request" onClose={onClose} restoreFocusTo={restoreFocusTo} widthClassName="sm:w-[min(720px,92vw)]">
      <PanelShell
        onClose={onClose}
        closeLabel={CLOSE_LABEL}
        title={shop.name}
        navLabel="Change request sections"
        sections={sections}
        activeSection={section}
        onSectionChange={onSectionChange}
      >
        {section === 'name' && nameReq && (
          <>
            <dl className="space-y-2 text-sm">
              <Field label="Current name">{shop.name}</Field>
              <Field label="Requested name"><span className="font-medium text-indigo-700">{nameReq.requestedName}</span></Field>
              <Field label="Requested slug"><span className="font-mono text-xs">{nameReq.requestedSlug}</span></Field>
              <Field label="Requested By">{requestedByText(nameReq)}</Field>
              <Field label="Requested At">{formatDate(nameReq.requestedAt)}</Field>
            </dl>
            <DecisionButtons state={nameState} shopId={shop.id} />
          </>
        )}
        {section === 'address' && addrReq && (
          <>
            <dl className="space-y-2 text-sm">
              <Field label="Current address">{formatAddress(shop.address)}</Field>
              <Field label="Requested address"><span className="font-medium text-indigo-700">{formatAddress(addrReq.requestedAddress)}</span></Field>
              <Field label="Requested By">{requestedByText(addrReq)}</Field>
              <Field label="Requested At">{formatDate(addrReq.requestedAt)}</Field>
            </dl>
            <DecisionButtons state={addressState} shopId={shop.id} />
          </>
        )}
      </PanelShell>
    </SidePanel>
  );
}
