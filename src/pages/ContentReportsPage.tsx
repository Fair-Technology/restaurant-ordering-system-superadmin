import { ErrorCard } from '../components/ui/ErrorCard';
import { usePageTitle } from '../features/layout/usePageTitle';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useDecideContentReportMutation,
  useGetShopsQuery,
  useListContentReportsQuery,
  useSetShopOfflineBySuperadminMutation,
  type ContentReport,
} from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import { daysSince, formatWaiting, formatWaitingBare, isOverdueWaiting } from '../utils/date';
import { ChevronLeft, ChevronRight, Flag, TriangleAlert } from 'lucide-react';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { SidePanel } from '../components/ui/SidePanel';
import { PanelShell } from '../components/ui/PanelShell';
import { WriteFieldset, WriteOnly } from '../auth/WriteOnly';
import { getShopStatus, STATUS_STYLE, SUPERADMIN_REASON_MAX } from './shop-status';
import { buildSuperadminOfflineRequest } from './shops-list';
import {
  ACTIONED_HINT,
  AUDIT_VISIBILITY_NOTE,
  REPORTS_SUBTITLE,
  REPORT_SCOPE_NOTE,
  DISMISSED_HINT,
  OFFLINE_POINTER_TEXT,
  REASON_PLACEHOLDER,
  CONTENT_REPORT_PAGE_SIZE,
  DECISION_REASON_MAX,
  EMPTY_FILTER_MESSAGE,
  EMPTY_PAST_END_MESSAGE,
  STATUS_FILTERS,
  categoryLabel,
  decisionErrorMessage,
  formatReceivedAt,
  hasMorePages,
  isAlreadyDecidedError,
  decidedByText,
  isDecided,
  isEmptyPastEnd,
  statusBadgeClass,
  statusLabel,
  validateDecisionReason,
  type StatusFilter,
} from './content-reports';

type Decision = 'actioned' | 'dismissed';

const CLOSE_LABEL = 'Close report panel';

function ReportAge({ report, bare = false }: { report: ContentReport; bare?: boolean }) {
  if (isDecided(report)) return null;
  const days = daysSince(report.receivedAt);
  if (days == null) return null;
  const overdue = isOverdueWaiting(days);
  return (
    <span className={`inline-flex items-center gap-1 ${overdue ? 'text-red-700 font-medium' : 'text-muted'}`}>
      {overdue && <TriangleAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      {bare ? formatWaitingBare(days) : formatWaiting(days)}
    </span>
  );
}

export function ContentReportsPage() {
  usePageTitle('Content reports');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // The row that opened the panel; SidePanel returns focus to it on close.
  const [triggerEl, setTriggerEl] = useState<HTMLElement | null>(null);

  const { data, isLoading, isError, error, isFetching, refetch } = useListContentReportsQuery({
    status: statusFilter,
    page,
    pageSize: CONTENT_REPORT_PAGE_SIZE,
  });

  const [decideContentReport, { isLoading: isDeciding }] = useDecideContentReportMutation();
  const [decision, setDecision] = useState<Decision>('actioned');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data: shopsData, isLoading: shopsLoading, isError: shopsError } = useGetShopsQuery();
  const [setSuperadminOffline, { isLoading: isSettingOffline }] =
    useSetShopOfflineBySuperadminMutation();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [offlineReason, setOfflineReason] = useState('');
  const [offlineError, setOfflineError] = useState<string | null>(null);

  const reports = data ?? [];
  // Derived from the current query data, so a refetch (tag invalidation or the 409 guard) re-renders
  // with the server's own row rather than a locally patched copy.
  const selected: ContentReport | undefined = reports.find((r) => r.id === selectedId);
  const shop = selected ? shopsData?.shops.find((s) => s.id === selected.shopId) : undefined;

  const resetDetail = () => {
    setDecision('actioned');
    setReason('');
    setFormError(null);
    setNotice(null);
    setConfirmOpen(false);
    setOfflineReason('');
    setOfflineError(null);
  };

  const selectReport = (id: string, trigger: HTMLElement) => {
    setTriggerEl(trigger);
    setSelectedId(id);
    resetDetail();
  };

  const closeDetail = () => {
    setSelectedId(null);
    resetDetail();
  };

  const changeFilter = (value: StatusFilter) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handleSubmit = async (report: ContentReport) => {
    setNotice(null);
    const validation = validateDecisionReason(reason);
    if (validation) {
      setFormError(validation);
      return;
    }
    setFormError(null);
    try {
      await decideContentReport({
        reportId: report.id,
        decideContentReportBody: { decision, reason: reason.trim() },
      }).unwrap();
      setNotice('Decision recorded.');
      setReason('');
      setDecision('actioned');
    } catch (err) {
      setFormError(decisionErrorMessage(err, 'Failed to record the decision'));
      if (isAlreadyDecidedError(err)) {
        // Someone else decided first: do not retry the POST, just read the true state back.
        void refetch();
      }
    }
  };

  const openOfflineConfirm = () => {
    setOfflineError(null);
    setConfirmOpen(true);
  };

  const closeOfflineConfirm = () => {
    if (isSettingOffline) return;
    setConfirmOpen(false);
    setOfflineReason('');
    setOfflineError(null);
  };

  const confirmOffline = async () => {
    if (!shop) return;
    const request = buildSuperadminOfflineRequest(shop, offlineReason);
    try {
      await setSuperadminOffline({
        shopId: request.shopId,
        body: { offline: request.offline, reason: request.reason },
      }).unwrap();
      setConfirmOpen(false);
      setOfflineReason('');
      setOfflineError(null);
    } catch (err) {
      setOfflineError(apiErrorMessage(err, 'Could not update the storefront. Please try again.'));
    }
  };

  if (isLoading) {
    return <LoadingScreen title="Loading content reports" subtitle="Fetching the report queue." />;
  }

  return (
    <div>
      <div className="mb-[18px] flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[13px] text-muted">Watch</div>
          <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Content reports</h1>
          <p className="mt-1 text-sm text-muted">
            {REPORTS_SUBTITLE}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value || 'all'}
              type="button"
              aria-pressed={statusFilter === filter.value}
              onClick={() => changeFilter(filter.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
                statusFilter === filter.value
                  ? 'bg-accent text-white border-indigo-600'
                  : 'bg-white border-line text-gray-600 hover:bg-cream'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {isError && (
        <ErrorCard resource="content reports" error={error} onRetry={() => refetch()} retrying={isFetching} />
      )}

      {!isError && reports.length === 0 && (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center">
          <Flag className="w-8 h-8 text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-muted">
            {isEmptyPastEnd(reports.length, page) ? EMPTY_PAST_END_MESSAGE : EMPTY_FILTER_MESSAGE}
          </p>
          {isEmptyPastEnd(reports.length, page) && (
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="mt-4 px-3 py-1.5 text-sm rounded-full border border-line bg-white hover:bg-cream transition-colors"
            >
              Back to the previous page
            </button>
          )}
        </div>
      )}

      {!isError && reports.length > 0 && (
        <div className="glass-card rounded-2xl border border-line bg-white overflow-hidden mb-4">
          <ul className="sm:hidden divide-y divide-line-soft" data-testid="reports-mobile-list">
            {reports.map((report) => (
              <li
                key={report.id}
                tabIndex={0}
                aria-label={`Open report from ${report.shopName}`}
                onClick={(event) => selectReport(report.id, event.currentTarget)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    selectReport(report.id, event.currentTarget);
                  }
                }}
                className={`cursor-pointer px-4 py-3 text-xs text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  report.id === selectedId ? 'bg-white' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="min-w-0">
                    <span className="text-sm font-medium text-ink break-words">{report.shopName}</span>
                    <p className="text-muted font-mono break-all">{report.shopSlug}</p>
                  </div>
                  <span className={`shrink-0 text-xs px-1.5 py-0.5 rounded ${statusBadgeClass(report.status)}`}>
                    {statusLabel(report.status)}
                  </span>
                </div>
                <p>Category: <span className="text-gray-700">{categoryLabel(report.category)}</span></p>
                <p>Received: <span className="text-gray-700">{formatReceivedAt(report.receivedAt)}</span></p>
                {!isDecided(report) && daysSince(report.receivedAt) != null && (
                  <p>Waiting: <ReportAge report={report} bare /></p>
                )}
                <p>
                  Decision:{' '}
                  <span className="text-gray-700">
                    {report.decision
                      ? `${statusLabel(report.decision.decision)} · ${decidedByText(report.decision)} · ${formatReceivedAt(report.decision.decidedAt)}`
                      : '—'}
                  </span>
                </p>
              </li>
            ))}
          </ul>
          <table className="hidden sm:table w-full text-sm">
            <thead>
              <tr className="border-b border-line-soft">
                <th scope="col" className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Shop
                </th>
                <th scope="col" className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Category
                </th>
                <th scope="col" className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden md:table-cell">
                  Received
                </th>
                <th scope="col" className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                  Status
                </th>
                <th scope="col" className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider hidden lg:table-cell">
                  Decision
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {reports.map((report) => (
                <tr
                  key={report.id}
                  tabIndex={0}
                  aria-label={`Open report from ${report.shopName}`}
                  onClick={(event) => selectReport(report.id, event.currentTarget)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      selectReport(report.id, event.currentTarget);
                    }
                  }}
                  className={`cursor-pointer hover:bg-cream transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    report.id === selectedId ? 'bg-white' : ''
                  }`}
                >
                  <td className="px-4 py-3">
                    <span className="font-medium text-ink">{report.shopName}</span>
                    <p className="text-xs text-muted font-mono mt-0.5">{report.shopSlug}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{categoryLabel(report.category)}</td>
                  <td className="px-4 py-3 text-muted hidden md:table-cell">
                    {formatReceivedAt(report.receivedAt)}
                    {!isDecided(report) && daysSince(report.receivedAt) != null && (
                      <span className="block text-xs mt-0.5">
                        <ReportAge report={report} />
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded ${statusBadgeClass(report.status)}`}
                    >
                      {statusLabel(report.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted hidden lg:table-cell">
                    {report.decision ? (
                      <span>
                        {statusLabel(report.decision.decision)}
                        <span className="text-xs text-muted block">
                          {decidedByText(report.decision)} · {formatReceivedAt(report.decision.decidedAt)}
                        </span>
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!isError && (reports.length > 0 || page > 1) && (
        <div className="flex items-center justify-end gap-3 text-sm text-muted">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-line bg-white hover:bg-cream disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Prev
          </button>
          <span>Page {page}</span>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={!hasMorePages(reports)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-line bg-white hover:bg-cream disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {selected && (
        <SidePanel label="Content report" onClose={closeDetail} restoreFocusTo={triggerEl} widthClassName="sm:w-[min(640px,92vw)]">
          <PanelShell
            onClose={closeDetail}
            closeLabel={CLOSE_LABEL}
            title={selected.shopName}
            subtitle={selected.shopSlug}
            headerExtra={
              <span className={`text-xs px-2 py-0.5 rounded ${statusBadgeClass(selected.status)}`}>
                {statusLabel(selected.status)}
              </span>
            }
            navLabel="Report sections"
            sections={[]}
            activeSection="report"
            onSectionChange={() => undefined}
          >
          <dl className="text-sm text-gray-600 mb-4 space-y-2">
            <div className="flex gap-2">
              <dt className="w-28 flex-shrink-0 text-muted">Category</dt>
              <dd>{categoryLabel(selected.category)}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-28 flex-shrink-0 text-muted">Received</dt>
              <dd>{formatReceivedAt(selected.receivedAt)}</dd>
            </div>
            {!isDecided(selected) && daysSince(selected.receivedAt) != null && (
              <div className="flex gap-2">
                <dt className="w-28 flex-shrink-0 text-muted">Waiting</dt>
                <dd><ReportAge report={selected} bare /></dd>
              </div>
            )}
            {selected.reporterName && (
              <div className="flex gap-2">
                <dt className="w-28 flex-shrink-0 text-muted">Reporter</dt>
                <dd>{selected.reporterName}</dd>
              </div>
            )}
            {selected.reporterEmail && (
              <div className="flex gap-2">
                <dt className="w-28 flex-shrink-0 text-muted">Email</dt>
                <dd>{selected.reporterEmail}</dd>
              </div>
            )}
            {selected.contentUrl && (
              <div className="flex gap-2">
                <dt className="w-28 flex-shrink-0 text-muted">Content</dt>
                <dd className="break-all">
                  <a
                    href={selected.contentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent hover:text-accent-strong underline"
                  >
                    {selected.contentUrl}
                  </a>
                </dd>
              </div>
            )}
          </dl>

          <div className="mb-6">
            <h3 className="text-[13px] font-semibold text-ink mb-1">
              Reporter&apos;s report
            </h3>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{selected.reason}</p>
            <p className="text-xs text-muted mt-1">{REPORT_SCOPE_NOTE}</p>
          </div>

          {/* Outside the isDecided ternary: the follow-up refetch that follows a 409 unmounts the
              decision form, so feedback rendered inside it would flash and vanish. */}
          {formError && (
            <p role="alert" className="text-sm text-red-700 mb-4">
              {formError}
            </p>
          )}
          <p role="status" aria-live="polite" className="text-sm text-green-700 mb-4">
            {notice ?? ''}
          </p>

          {isDecided(selected) ? (
            <div className="mb-6 rounded-2xl border border-line bg-white p-4">
              <h3 className="text-[13px] font-semibold text-ink mb-2">
                Recorded decision
              </h3>
              {selected.decision ? (
                <dl className="text-sm text-gray-600 space-y-1">
                  <div className="flex gap-2">
                    <dt className="w-28 flex-shrink-0 text-muted">Decision</dt>
                    <dd className="font-medium text-ink">
                      {statusLabel(selected.decision.decision)}
                    </dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-28 flex-shrink-0 text-muted">Reason</dt>
                    <dd className="whitespace-pre-wrap">{selected.decision.reason}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-28 flex-shrink-0 text-muted">Decided by</dt>
                    <dd>{decidedByText(selected.decision)}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-28 flex-shrink-0 text-muted">Decided at</dt>
                    <dd>{formatReceivedAt(selected.decision.decidedAt)}</dd>
                  </div>
                </dl>
              ) : (
                <p className="text-sm text-muted">No decision details were returned.</p>
              )}
            </div>
          ) : (
            <WriteFieldset className="mb-6 rounded-2xl border border-line bg-white p-4">
              <h3 className="text-[13px] font-semibold text-ink mb-2">
                Record the platform&apos;s decision
              </h3>
              <div className="flex flex-col gap-3 mb-3">
                {(['actioned', 'dismissed'] as const).map((value) => (
                  <div key={value} className="flex flex-col gap-1">
                    <label className="flex items-center gap-2 text-sm text-gray-600">
                      <input className="accent-accent"
                        type="radio"
                        name="decision"
                        value={value}
                        checked={decision === value}
                        onChange={() => setDecision(value)}
                        disabled={isDeciding}
                      />
                      {statusLabel(value)}
                    </label>
                    <p className="text-xs text-muted pl-6">
                      {value === 'actioned' ? ACTIONED_HINT : DISMISSED_HINT}
                    </p>
                    {value === 'actioned' && decision === 'actioned' && (
                      <p className="text-xs text-muted pl-6">
                        {OFFLINE_POINTER_TEXT}{' '}
                        <button
                          type="button"
                          onClick={() =>
                            document
                              .getElementById('report-storefront-section')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                          }
                          className="text-accent hover:text-accent-strong text-xs font-medium transition-colors"
                        >
                          Go to Storefront
                        </button>
                      </p>
                    )}
                  </div>
                ))}
              </div>
              <label className="block text-sm text-gray-600 mb-3">
                Reason (required)
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={DECISION_REASON_MAX}
                  rows={3}
                  placeholder={REASON_PLACEHOLDER}
                  disabled={isDeciding}
                  className="mt-1 w-full px-3 py-2 text-sm border border-line rounded-[10px] focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </label>
              <p className="text-xs text-muted mb-3">{AUDIT_VISIBILITY_NOTE}</p>
              <WriteOnly>
                <button
                  onClick={() => handleSubmit(selected)}
                  disabled={isDeciding}
                  className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50 transition-colors"
                >
                  {isDeciding ? 'Saving...' : 'Record decision'}
                </button>
              </WriteOnly>
            </WriteFieldset>
          )}

          <div id="report-storefront-section" className="rounded-2xl border border-line bg-white p-4">
            <h3 className="text-[13px] font-semibold text-ink mb-2">
              Storefront
            </h3>
            {shop ? (
              <>
                <div className="flex items-center gap-2 mb-3">
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded ${STATUS_STYLE[getShopStatus(shop).kind]}`}
                  >
                    {getShopStatus(shop).label}
                  </span>
                  <Link
                    to="/shops"
                    className="text-accent hover:text-accent-strong text-xs font-medium transition-colors"
                  >
                    Open in Shops
                  </Link>
                </div>
                {!confirmOpen ? (
                  <WriteOnly>
                    <button
                      onClick={openOfflineConfirm}
                      className={`${
                        shop.offlineBySuperadmin
                          ? 'text-green-700 hover:text-green-900'
                          : 'text-red-600 hover:text-red-800'
                      } text-xs font-medium transition-colors`}
                    >
                      {shop.offlineBySuperadmin ? 'Bring back online' : 'Take storefront offline'}
                    </button>
                  </WriteOnly>
                ) : (
                  <div>
                    <p className="text-sm text-gray-600 mb-2">
                      {shop.offlineBySuperadmin
                        ? 'This removes the platform offline lock only.'
                        : 'The storefront shows no menu and diners see an offline notice. Only a platform operator can undo this.'}
                    </p>
                    {!shop.offlineBySuperadmin && (
                      <label className="block text-sm text-gray-600 mb-3">
                        Internal reason (optional)
                        <textarea
                          value={offlineReason}
                          onChange={(e) => setOfflineReason(e.target.value)}
                          maxLength={SUPERADMIN_REASON_MAX}
                          rows={3}
                          className="mt-1 w-full px-3 py-2 text-sm border border-line rounded-[10px] focus:outline-none focus:ring-2 focus:ring-accent"
                        />
                      </label>
                    )}
                    {offlineError && (
                      <p role="alert" className="text-sm text-red-700 mb-3">
                        {offlineError}
                      </p>
                    )}
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={closeOfflineConfirm}
                        disabled={isSettingOffline}
                        className="px-3 py-1.5 text-sm rounded-full border border-line hover:bg-cream disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={confirmOffline}
                        disabled={isSettingOffline}
                        className="px-3 py-1.5 text-sm rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-50"
                      >
                        {isSettingOffline ? 'Saving...' : 'Confirm'}
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : shopsLoading || shopsError ? (
              <>
                <p className="text-sm text-muted mb-2">Checking the storefront…</p>
                <Link
                  to="/shops"
                  className="text-accent hover:text-accent-strong text-xs font-medium transition-colors"
                >
                  Open in Shops
                </Link>
              </>
            ) : (
              <>
                <p className="text-sm text-muted mb-2">
                  This shop is not in the loaded shop list, so its storefront state is unknown.
                </p>
                <WriteOnly>
                  <button
                    disabled
                    className="text-xs font-medium text-muted cursor-not-allowed"
                  >
                    Storefront switch unavailable
                  </button>
                </WriteOnly>
                <Link
                  to="/shops"
                  className="ml-4 text-accent hover:text-accent-strong text-xs font-medium transition-colors"
                >
                  Open in Shops
                </Link>
              </>
            )}
          </div>
          </PanelShell>
        </SidePanel>
      )}
    </div>
  );
}
