import type { ReactNode } from 'react';

/**
 * success/warning/danger/info/neutral are the five semantic tints.
 * `attention` is the in-between orange: worse than warning, not yet danger
 * (e.g. offline for a legal reason, a cancelled subscription).
 */
export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'attention';

export interface BadgeProps {
  variant: BadgeVariant;
  children: ReactNode;
  /** Decorative 6px dot in the label colour, before the label. Default true. */
  dot?: boolean;
  className?: string;
  title?: string;
  'data-testid'?: string;
  /** Any other data-* attribute (e.g. data-kind) is passed through to the pill. */
  [dataAttr: `data-${string}`]: string | undefined;
}

// Soft tint background / deep text; every pair is >= 4.5:1 (see Badge.test.tsx).
const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  success: 'bg-[#dcfce7] text-[#166534]',
  warning: 'bg-[#fef3c7] text-[#92400e]',
  danger: 'bg-[#fee2e2] text-[#991b1b]',
  info: 'bg-[#dbeafe] text-[#1e40af]',
  neutral: 'bg-[#f1f5f9] text-[#334155]',
  attention: 'bg-[#ffedd5] text-[#9a3412]',
};

const dataAttrs = (rest: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(rest).filter(([k]) => k.startsWith('data-')));

/** Status pill. The label always states the status; the dot is decoration only. */
export function Badge({ variant, children, dot = true, className = '', title, ...rest }: BadgeProps) {
  return (
    <span
      {...dataAttrs(rest)}
      title={title}
      className={`inline-flex items-center whitespace-nowrap rounded-full py-[2px] px-[10px] text-xs font-semibold ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {dot && <span aria-hidden="true" data-testid="badge-dot" className="mr-1 inline-block h-1.5 w-1.5 flex-none rounded-full bg-current" />}
      {children}
    </span>
  );
}
