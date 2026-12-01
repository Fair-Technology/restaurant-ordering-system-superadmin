import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Visible keyboard focus used across the panel controls. */
export const panelFocusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export type PanelTone = 'ok' | 'warn' | 'muted';
const toneText: Record<PanelTone, string> = { ok: 'text-green-800', warn: 'text-amber-800', muted: 'text-muted' };

export interface PanelSection<K extends string = string> {
  key: K;
  label: string;
  /** One muted line under the label. */
  status: { text: string; tone?: PanelTone };
}

interface PanelShellProps<K extends string> {
  onClose: () => void;
  closeLabel: string;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Right side of the header (e.g. a status pill). */
  headerExtra?: ReactNode;
  navLabel: string;
  sections: PanelSection<K>[];
  activeSection: K;
  onSectionChange: (key: K) => void;
  /** The active section's content. */
  children: ReactNode;
  /** Left of the footer (e.g. a destructive or state-changing action). */
  footerLeft?: ReactNode;
  /** Right of the footer (save status, Discard, Save). */
  footerRight?: ReactNode;
}

/**
 * Chrome of a wide slide-over: header (close button, title, subtitle, extra), a section nav with a
 * status line per section (horizontal pills on a phone), the active section, and a one-row footer.
 */
export function PanelShell<K extends string>({
  onClose, closeLabel, title, subtitle, headerExtra, navLabel, sections, activeSection, onSectionChange, children, footerLeft, footerRight,
}: PanelShellProps<K>) {
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [activeSection]);
  const active = sections.find((s) => s.key === activeSection);
  const hasFooter = footerLeft || footerRight;

  return (
    <div className="flex min-h-0 flex-1 flex-col text-ink">
      <header className="flex min-h-[64px] flex-none flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-2 pl-3 pr-4 sm:min-h-[72px] sm:flex-nowrap sm:gap-4 sm:pl-5 sm:pr-7">
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className={`inline-flex h-10 w-10 flex-none items-center justify-center rounded-full bg-sand hover:bg-indigo-200 sm:h-11 sm:w-11 ${panelFocusRing}`}
        >
          <X size={18} strokeWidth={2.5} aria-hidden="true" />
        </button>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="truncate text-lg font-bold leading-6 sm:text-[22px] sm:leading-7">{title}</h2>
          {subtitle && <span className="truncate text-xs leading-[18px] text-muted sm:text-[13px]">{subtitle}</span>}
        </div>
        {headerExtra && <div className="order-last flex w-full flex-wrap items-center gap-2 pb-1 pl-[52px] sm:order-none sm:w-auto sm:flex-none sm:flex-nowrap sm:gap-3 sm:p-0">{headerExtra}</div>}
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {sections.length > 0 && (
          <nav
            aria-label={navLabel}
            className="flex flex-none flex-wrap gap-1.5 border-b border-line p-2 sm:p-3 md:w-[240px] md:flex-col md:border-b-0 md:border-r md:px-4 md:py-5"
          >
            {sections.map((s) => {
              const on = s.key === activeSection;
              return (
                <button
                  key={s.key}
                  type="button"
                  aria-current={on ? 'page' : undefined}
                  onClick={() => onSectionChange(s.key)}
                  className={`flex flex-none flex-col items-start justify-center gap-0.5 rounded-full border px-4 py-1.5 text-left md:min-h-[60px] md:rounded-[14px] md:px-3.5 md:py-2 ${panelFocusRing} ${
                    on ? 'border-line bg-cream shadow-[inset_0_-3px_0_var(--color-accent)] md:shadow-[inset_3px_0_0_var(--color-accent)]' : 'border-transparent hover:bg-cream/60'
                  }`}
                >
                  <span className="whitespace-nowrap text-sm font-semibold leading-5 md:text-[15px]">{s.label}</span>
                  <span className={`hidden max-w-full truncate text-[13px] font-medium leading-[18px] md:block ${toneText[s.status.tone ?? 'muted']}`}>
                    {s.status.text}
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        <section ref={mainRef} aria-label={active?.label} className="min-w-0 flex-1 overflow-y-auto px-4 pb-10 pt-5 sm:px-6 md:px-9 md:pt-7">
          <div className="flex max-w-[720px] flex-col gap-5">{children}</div>
        </section>
      </div>

      {hasFooter && (
        <footer className="flex min-h-[64px] flex-none flex-wrap items-center gap-2 border-t border-line px-3 py-2 sm:min-h-[72px] sm:flex-nowrap sm:gap-3 sm:px-7">
          {footerLeft && <div className="flex w-full min-w-0 items-center sm:w-auto sm:flex-initial">{footerLeft}</div>}
          {footerRight && <div className="flex w-full min-w-0 flex-col items-stretch gap-2 sm:ml-auto sm:w-auto sm:flex-none sm:flex-row sm:items-center sm:gap-3">{footerRight}</div>}
        </footer>
      )}
    </div>
  );
}

/** The saved / unsaved dot + text in the footer. The full text is shown on every width. */
export function PanelSaveStatus({ dirty, unsavedText, savedText }: { dirty: boolean; unsavedText: string; savedText: string }) {
  return (
    <span role="status" className={`flex w-full items-center gap-2 sm:w-auto text-sm font-semibold leading-5 ${dirty ? 'text-amber-700' : 'text-green-700'}`}>
      <span aria-hidden="true" className={`h-2 w-2 flex-none rounded-full ${dirty ? 'bg-amber-500' : 'bg-green-600'}`} />
      <span className="whitespace-nowrap">{dirty ? unsavedText : savedText}</span>
    </span>
  );
}

/** Discard + Save buttons of an edit footer (both disabled until something changed). */
export function PanelDiscardSave({
  dirty, isSaving, onDiscard, onSave, discardLabel, saveLabel,
}: {
  dirty: boolean;
  isSaving: boolean;
  onDiscard: () => void;
  onSave: () => void;
  discardLabel: string;
  saveLabel: string;
}) {
  return (
    <div className="flex w-full gap-2 sm:w-auto sm:flex-none sm:gap-3">
      <button
        type="button"
        disabled={!dirty || isSaving}
        onClick={onDiscard}
        className={`h-11 min-w-0 flex-1 whitespace-nowrap rounded-full border border-line bg-white px-3 text-sm font-semibold hover:bg-cream disabled:opacity-40 disabled:hover:bg-white sm:flex-none sm:px-5 ${panelFocusRing}`}
      >
        {discardLabel}
      </button>
      <button
        type="button"
        disabled={!dirty || isSaving}
        onClick={onSave}
        className={`h-11 min-w-0 flex-1 whitespace-nowrap rounded-full bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-strong disabled:opacity-40 sm:flex-none sm:px-6 ${panelFocusRing}`}
      >
        {saveLabel}
      </button>
    </div>
  );
}
