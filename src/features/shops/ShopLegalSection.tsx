import { useTranslation } from 'react-i18next';
import type { ShopLegalSummaryDto } from '../../services/api';
import { formatDate } from '../../utils/date';
import { dateOnlyToIso, legalDocRows, type LegalDocState } from '../../pages/shop-legal';

const fmt = (d: string | null) => (d ? formatDate(dateOnlyToIso(d)) : null);

/** Read-only: which legal documents the shop accepted. Independent of write access; there are no actions. */
export function ShopLegalSection({ summary }: { summary: ShopLegalSummaryDto | undefined }) {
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
        return { text: date ? t('state.waiting', { date }) : t('state.waitingNoDate'), className: 'text-amber-700' };
      }
      case 'overdue': {
        const date = fmt(s.since);
        return { text: date ? t('state.overdue', { date }) : t('state.overdueNoDate'), className: 'text-red-600' };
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
