import type { ShopLegalSummaryDto } from '../../services/api';
import { formatDate } from '../../utils/date';
import { dateOnlyToIso, daysOverdue, legalDocRows, type LegalDocState } from '../../pages/shop-legal';

const DOC_TITLES = {
  dpa: 'Data processing agreement (DPA)',
  privacyNotice: 'Privacy notice',
  platformTerms: 'Platform terms',
} as const;

const fmt = (d: string | null) => (d ? formatDate(dateOnlyToIso(d)) : null);

/** Read-only: which legal documents the shop accepted. Independent of write access; there are no actions. */
export function ShopLegalSection({
  summary,
  isShopCurrentlyOffline,
}: {
  summary: ShopLegalSummaryDto | undefined;
  /** True when the shop is offline right now for ANY reason (platform takedown or legal-overdue).
   * While true, a waiting (not-yet-overdue) document should not say "will be taken offline" -
   * the shop already is offline, for whatever reason; that sentence only makes sense for a shop
   * that is still online and still has something to lose. */
  isShopCurrentlyOffline: boolean;
}) {
  if (!summary) return null;

  const describe = (s: LegalDocState): { text: string; className: string } => {
    switch (s.kind) {
      case 'accepted': {
        const date = fmt(s.at);
        return {
          text: date ? `Accepted version ${s.version} on ${date}` : `Accepted version ${s.version}`,
          className: 'text-green-700',
        };
      }
      case 'waiting': {
        const date = fmt(s.from);
        const text = !date
          ? 'Waiting for acceptance'
          : isShopCurrentlyOffline
            ? `Waiting, due ${date}`
            : `Waiting, due ${date} The shop is taken offline on ${date} if not accepted.`;
        return { text, className: 'text-amber-700' };
      }
      case 'overdue': {
        const date = fmt(s.since);
        const days = daysOverdue(s.since);
        const text = !date
          ? 'Overdue'
          : days === null
            ? `Overdue since ${date}`
            : `Overdue since ${date} - ${days} ${days === 1 ? 'day' : 'days'}`;
        return { text, className: 'text-red-600' };
      }
      case 'notAccepted':
        return { text: 'Must accept before switching on', className: 'text-amber-700' };
      case 'neverAccepted':
        return s.open
          ? { text: 'Not accepted yet', className: 'text-amber-700' }
          : { text: 'Nothing to accept yet', className: 'text-muted' };
      case 'notPublished':
        return { text: 'Not published yet, nothing to accept', className: 'text-muted' };
      case 'unavailable':
        return { text: 'Not available yet: the legal imprint or platform identity is incomplete', className: 'text-muted' };
    }
  };

  return (
    <>
      {legalDocRows(summary).map(({ key, state }) => {
        const { text, className } = describe(state);
        return (
          <div key={key} data-testid={`legal-doc-${key}`} data-state={state.kind} className="glass-card rounded-2xl border border-line bg-white p-5 space-y-1">
            <h3 className="text-base font-semibold text-ink">{DOC_TITLES[key]}</h3>
            <p className={`text-sm ${className}`}>{text}</p>
          </div>
        );
      })}
    </>
  );
}
