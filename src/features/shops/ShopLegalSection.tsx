import { useTranslation } from 'react-i18next';
import type { ShopLegalSummaryDto } from '../../services/api';
import { formatDate } from '../../utils/date';
import { dateOnlyToIso, daysOverdue, legalDocRows, type LegalDocState } from '../../pages/shop-legal';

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
  const { t } = useTranslation('legal');
  if (!summary) return null;

  const describe = (s: LegalDocState): { text: string; className: string } => {
    switch (s.kind) {
      case 'accepted': {
        const date = fmt(s.at);
        return {
          text: date ? t('state.accepted', { version: s.version, date }) : t('state.acceptedNoDate', { version: s.version }),
          className: 'text-green-700',
        };
      }
      case 'waiting': {
        const date = fmt(s.from);
        const text = !date
          ? t('state.waitingNoDate')
          : isShopCurrentlyOffline
            ? t('state.waiting', { date })
            : `${t('state.waiting', { date })} ${t('state.graceWarning', { date })}`;
        return { text, className: 'text-amber-700' };
      }
      case 'overdue': {
        const date = fmt(s.since);
        const days = daysOverdue(s.since);
        const text = !date
          ? t('state.overdueNoDate')
          : days === null
            ? t('state.overdue', { date })
            : t('state.overdueWithDays', { date, count: days });
        return { text, className: 'text-red-600' };
      }
      case 'neverAccepted':
        return s.open
          ? { text: t('state.neverAccepted'), className: 'text-amber-700' }
          : { text: t('state.nothingToAccept'), className: 'text-muted' };
      case 'notPublished':
        return { text: t('state.notPublished'), className: 'text-muted' };
      case 'unavailable':
        return { text: t('state.unavailable'), className: 'text-muted' };
    }
  };

  return (
    <>
      {legalDocRows(summary).map(({ key, state }) => {
        const { text, className } = describe(state);
        return (
          <div key={key} data-testid={`legal-doc-${key}`} data-state={state.kind} className="glass-card rounded-2xl border border-line bg-white p-5 space-y-1">
            <h3 className="text-base font-semibold text-ink">{t(`doc.${key}`)}</h3>
            <p className={`text-sm ${className}`}>{text}</p>
          </div>
        );
      })}
    </>
  );
}
