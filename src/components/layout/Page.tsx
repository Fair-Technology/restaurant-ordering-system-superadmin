import type { ReactNode } from 'react';
import { chipClass } from './pageStyles';

/**
 * Building blocks shared by every superadmin page (same shapes as rs-admin's Page.tsx): a header with an
 * eyebrow and title, white bordered sections on the pale-blue page, chips, a toolbar and a pager.
 */

interface PageHeaderProps {
  /** Small line above the title: the sidebar group ("Restaurants", "Watch", "Platform") */
  eyebrow?: ReactNode;
  title: ReactNode;
  count?: ReactNode;
  /** Buttons on the right */
  actions?: ReactNode;
  /** A line of help under the title */
  description?: ReactNode;
}

export function PageHeader({ eyebrow, title, count, actions, description }: PageHeaderProps) {
  return (
    <div className="mb-[18px] flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="text-[13px] text-muted">{eyebrow}</div>}
        <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">
          {title}
          {count !== undefined && count !== null && (
            <span className="ml-2 font-sans text-[15px] font-medium text-muted">{count}</span>
          )}
        </h1>
        {description && <div className="mt-1 max-w-2xl text-sm text-muted">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

interface SectionProps {
  title?: ReactNode;
  count?: ReactNode;
  hint?: ReactNode;
  actions?: ReactNode;
  id?: string;
  /** Pad the body (forms, text). Lists of rows leave it off and pad their rows. */
  padded?: boolean;
  description?: ReactNode;
  tone?: 'default' | 'danger';
  className?: string;
  children?: ReactNode;
}

/** A flat white section with a title row. */
export function Section({
  title,
  count,
  hint,
  actions,
  id,
  padded = false,
  description,
  tone = 'default',
  className = '',
  children,
}: SectionProps) {
  const border = tone === 'danger' ? 'border-[#f5c2bd]' : 'border-line';
  return (
    <section id={id} className={`mb-[18px] scroll-mt-6 overflow-hidden rounded-2xl border bg-white ${border} ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-line-soft px-4 py-3">
          {title && <h2 className={`text-[15px] font-bold ${tone === 'danger' ? 'text-[#b42318]' : 'text-ink'}`}>{title}</h2>}
          {count !== undefined && count !== null && <span className="text-[13px] text-muted">{count}</span>}
          {hint && <span className="ml-auto text-[13px] text-muted">{hint}</span>}
          {actions && <div className={`${hint ? '' : 'ml-auto'} flex items-center gap-2`}>{actions}</div>}
        </div>
      )}
      {description && <p className="border-b border-line-soft px-4 py-2.5 text-[13px] text-muted">{description}</p>}
      {padded ? <div className="p-4 sm:p-5">{children}</div> : children}
    </section>
  );
}

/** One row in a section list: hover tint, hairline between rows, optional selection bar. */
export function Row({
  selected = false,
  onSelect,
  children,
  className = '',
}: {
  selected?: boolean;
  onSelect?: () => void;
  children: ReactNode;
  className?: string;
}) {
  const base = `flex items-center gap-3 border-b border-line-soft px-4 py-3 last:border-b-0 ${
    selected ? 'bg-cream shadow-[inset_3px_0_0_var(--color-accent)]' : ''
  } ${className}`;
  if (!onSelect) return <div className={base}>{children}</div>;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-current={selected ? 'true' : undefined}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`${base} cursor-pointer transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent`}
    >
      {children}
    </div>
  );
}

/** Text for an empty section. */
export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="p-4 text-sm text-muted">{children}</p>;
}

export function Chip({
  active,
  onClick,
  count,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count?: number | null;
  children: ReactNode;
}) {
  return (
    <button type="button" aria-pressed={active} className={chipClass(active)} onClick={onClick}>
      {children}
      {count !== undefined && count !== null && <span className="text-xs opacity-70">{count}</span>}
    </button>
  );
}

/** A row of chips (and a search field, if given) under the page header. */
export function Toolbar({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div role={label ? 'group' : undefined} aria-label={label} className="mb-3.5 flex flex-wrap items-center gap-2">
      {children}
    </div>
  );
}
