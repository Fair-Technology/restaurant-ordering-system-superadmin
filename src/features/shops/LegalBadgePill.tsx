import type { ShopLegalSummaryDto } from '../../services/api';
import { formatDate, formatDateShort } from '../../utils/date';
import { Badge } from '../../components/ui/Badge';
import { dateOnlyToIso, legalBadge } from '../../pages/shop-legal';

/** The single worst-case legal pill of a Shops list row; nothing when all is in order. Renders two spans (full + short, toggled by breakpoint) because the 640-1023px table is too narrow for the full sentence (t_37151437). */
export function LegalBadgePill({ summary }: { summary: ShopLegalSummaryDto | undefined }) {
  const badge = legalBadge(summary);
  if (!badge) return null;
  let fullText: string;
  let shortText: string;
  if (badge.kind === 'notAccepted') {
    fullText = 'Not accepted';
    shortText = 'Not accepted';
  } else {
    const date = badge.kind === 'overdue' ? badge.since : badge.from;
    const fullDate = date ? formatDate(dateOnlyToIso(date)) : null;
    const shortDate = date ? formatDateShort(dateOnlyToIso(date)) : null;
    const overdue = badge.kind === 'overdue';
    fullText = overdue ? (fullDate ? `Overdue since ${fullDate}` : 'Overdue') : fullDate ? `Due ${fullDate}` : 'Open';
    shortText = overdue ? (shortDate ? `Overdue ${shortDate}` : 'Overdue') : shortDate ? `Due ${shortDate}` : 'Open';
  }
  return (
    <Badge variant={badge.kind === 'overdue' ? 'danger' : 'warning'} data-testid="legal-badge" data-kind={badge.kind} title={fullText}>
      <span data-testid="legal-badge-full" className="inline sm:hidden lg:inline">{fullText}</span>
      <span data-testid="legal-badge-short" className="hidden sm:inline lg:hidden" aria-hidden="true">{shortText}</span>
    </Badge>
  );
}
