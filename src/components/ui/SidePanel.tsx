import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useModalA11y } from '../../hooks/useModalA11y';

interface SidePanelProps {
  /** aria-label of the dialog. */
  label: string;
  /** Called for backdrop click and Escape. */
  onClose: () => void;
  children: ReactNode;
  /** Element to refocus on close (the list row that opened the panel). */
  restoreFocusTo?: HTMLElement | null;
  /** Skip Escape-to-close while true (e.g. a save is in flight). */
  closeDisabled?: boolean;
  /** Width classes applied from the `sm:` breakpoint up (full-screen below). */
  widthClassName?: string;
}

/**
 * Right-hand slide-in panel: Escape closes, Tab is trapped, focus returns to the opener, and body
 * scroll is locked while mounted. The close button is drawn by the content (see PanelShell).
 */
export function SidePanel({
  label,
  onClose,
  children,
  restoreFocusTo,
  closeDisabled = false,
  widthClassName = 'sm:w-[min(960px,92vw)]',
}: SidePanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onKeyDown = useModalA11y({ onClose, containerRef: panelRef, disabled: closeDisabled, restoreFocusTo });

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[45] flex justify-end bg-ink/30" onClick={closeDisabled ? undefined : onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={`animate-drawer-in-right flex h-full w-full flex-col bg-white outline-none ${widthClassName}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
