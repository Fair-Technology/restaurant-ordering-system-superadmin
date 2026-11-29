import type { RejectionFlag } from '../services/api';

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
  if (flags.length === 0) return <span className="text-gray-400 text-sm">—</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {flags.map((f) => (
        <span key={f} className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
          {flagLabel(f, recentRejections)}
        </span>
      ))}
    </div>
  );
}
