import { useTranslation } from 'react-i18next';
import type { ShopLegalSummaryDto } from '../../services/api';
import { formatDate } from '../../utils/date';
import { LEGAL_BADGE_STYLE, dateOnlyToIso, legalBadge } from '../../pages/shop-legal';

/** The single worst-case legal pill of a Shops list row; nothing when all is in order. */
export function LegalBadgePill({ summary }: { summary: ShopLegalSummaryDto | undefined }) {
  const { t } = useTranslation('legal');
  const badge = legalBadge(summary);
  if (!badge) return null;
  const date = badge.kind === 'overdue' ? badge.since : badge.from;
  const formatted = date ? formatDate(dateOnlyToIso(date)) : null;
  const text =
    badge.kind === 'overdue'
      ? formatted ? t('badge.overdue', { date: formatted }) : t('badge.overdueNoDate')
      : formatted ? t('badge.due', { date: formatted }) : t('badge.open');
  return (
    <span data-testid="legal-badge" data-kind={badge.kind} className={`text-xs px-1.5 py-0.5 rounded whitespace-nowrap ${LEGAL_BADGE_STYLE[badge.kind]}`}>
      {text}
    </span>
  );
}
