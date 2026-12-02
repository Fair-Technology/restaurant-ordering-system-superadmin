import type { RejectionFlag } from '../services/api';
import { Badge } from './ui/Badge';

function flagLabel(flag: RejectionFlag, recentRejections: number): string {
  if (flag === 'high_rate') return 'High decline rate';
  const noun = recentRejections === 1 ? 'decline' : 'declines';
  return `${recentRejections} ${noun} in 7 days while close to the limit`;
}

export function RejectionFlagBadges({
  flags,
  recentRejections,
}: {
  flags: RejectionFlag[];
  recentRejections: number;
}) {
  if (flags.length === 0) return <span className="text-muted text-sm">—</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {flags.map((f) => (
        <Badge key={f} variant="danger">
          {flagLabel(f, recentRejections)}
        </Badge>
      ))}
    </div>
  );
}
