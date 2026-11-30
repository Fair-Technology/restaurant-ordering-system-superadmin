/** Class names shared by the page building blocks and by pages that need the same look on their own elements. */

export const FOCUS_RING =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2';

/** A filter chip: indigo when on, white with a neutral border when off. */
export const chipClass = (active: boolean) =>
  `inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors ${FOCUS_RING} ${
    active ? 'border-accent bg-accent text-white' : 'border-line bg-white text-ink hover:bg-cream'
  }`;

/** A small pill button inside a list row: filled for the main action, outlined otherwise. */
export const pillClass = (primary: boolean) =>
  `h-[34px] rounded-full px-3.5 text-[13px] font-bold whitespace-nowrap disabled:opacity-50 ${FOCUS_RING} ${
    primary ? 'bg-accent text-white hover:bg-accent-strong' : 'border border-line bg-white text-ink hover:bg-cream'
  }`;

/** Bordered form field (inputs, selects, textareas). */
export const inputClass =
  'w-full rounded-[10px] border border-line bg-white px-3 py-2 text-sm text-ink placeholder-gray-400 ' +
  'focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:bg-gray-50 disabled:text-gray-500 transition-colors';

/** Form field label. */
export const labelClass = 'mb-1 block text-[13px] font-semibold text-ink';

/** Table header cell. */
export const thClass = 'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted';

/** Status badges. */
export const badgeClass = {
  neutral: 'rounded-full bg-cream px-2 py-0.5 text-[11px] font-bold text-ink',
  good: 'rounded-full bg-[#e6f3ea] px-2 py-0.5 text-[11px] font-bold text-[#1d5a32]',
  warn: 'rounded-full bg-[#fff6e0] px-2 py-0.5 text-[11px] font-bold text-[#8a5a00]',
  bad: 'rounded-full bg-[#fdeceb] px-2 py-0.5 text-[11px] font-bold text-[#b42318]',
} as const;

/** Flat white card chrome. */
export const cardClass = 'rounded-2xl border border-line bg-white';
