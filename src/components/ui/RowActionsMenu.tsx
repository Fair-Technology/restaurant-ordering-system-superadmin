import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Link, type LinkProps } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';

const ITEM_BASE =
  'flex w-full items-center gap-1 px-3 py-2 text-left text-sm focus:outline-none focus:bg-indigo-50 hover:bg-indigo-50';
const GAP = 8;

const MenuContext = createContext<{ close: () => void; getTrigger: () => HTMLElement | null }>({
  close: () => undefined,
  getTrigger: () => null,
});

type Position = { right: number; top?: number; bottom?: number };

/**
 * "⋯" trigger + dropdown of row actions. The menu is portaled to <body> with
 * `position: fixed`, so a table's overflow-x-auto container never clips it. It opens
 * upward when there is not enough room below, and closes on scroll/resize (simplest
 * way to keep a fixed-position menu aligned with its trigger).
 */
export function RowActionsMenu({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<Position | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const close = useCallback(() => setOpen(false), []);

  const items = () =>
    Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? [],
    );

  // Position as soon as the menu node mounts (before paint), using its measured height.
  const setMenuNode = useCallback((menu: HTMLDivElement | null) => {
    menuRef.current = menu;
    const trigger = triggerRef.current;
    if (!menu || !trigger) return;
    const rect = trigger.getBoundingClientRect();
    const height = menu.offsetHeight;
    const below = window.innerHeight - rect.bottom;
    const right = Math.max(GAP, window.innerWidth - rect.right);
    if (below < height + GAP && rect.top > below) {
      setPos({ right, bottom: window.innerHeight - rect.top + 4 });
    } else {
      setPos({ right, top: rect.bottom + 4 });
    }
  }, []);

  // Focus the first item once the menu has been positioned (and so is visible).
  useEffect(() => {
    if (open && pos) items()[0]?.focus();
  }, [open, pos]);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [open, close]);

  const onMenuKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Tab') {
      setOpen(false);
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const list = items();
    if (list.length === 0) return;
    const idx = list.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === 'ArrowDown'
        ? (idx + 1) % list.length
        : (idx <= 0 ? list.length : idx) - 1;
    list[next].focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Actions for ${name}`}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-500 hover:bg-white/60 hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-300"
      >
        <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <MenuContext.Provider value={{ close, getTrigger: () => triggerRef.current }}>
            <div
              ref={setMenuNode}
              role="menu"
              aria-label={`Actions for ${name}`}
              onKeyDown={onMenuKeyDown}
              style={{
                position: 'fixed',
                right: pos?.right ?? 0,
                top: pos?.top,
                bottom: pos?.bottom,
                visibility: pos ? 'visible' : 'hidden',
              }}
              className="z-40 min-w-[11rem] rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
            >
              {children}
            </div>
          </MenuContext.Provider>,
          document.body,
        )}
    </>
  );
}

/** A button item. Closes the menu first, then runs `onSelect` on the next tick so a dialog it opens isn't dismissed by the outside-click handler. */
export function MenuAction({
  onSelect,
  className = 'text-gray-700',
  ...rest
}: {
  onSelect: (trigger: HTMLElement | null) => void;
  className?: string;
  children: ReactNode;
  'aria-label'?: string;
}) {
  const { close, getTrigger } = useContext(MenuContext);
  return (
    <button
      type="button"
      role="menuitem"
      {...rest}
      onClick={() => {
        const trigger = getTrigger();
        close();
        setTimeout(() => onSelect(trigger), 0);
      }}
      className={`${ITEM_BASE} ${className}`}
    />
  );
}

export function MenuLink({ className = 'text-gray-700', onClick, ...rest }: LinkProps) {
  const { close } = useContext(MenuContext);
  return (
    <Link
      role="menuitem"
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        close();
      }}
      className={`${ITEM_BASE} ${className}`}
    />
  );
}

/** Read-only informational row: visible and readable, but not an action. */
export function MenuInfo({ children, ...rest }: { children: ReactNode; 'aria-label'?: string }) {
  return (
    <div role="menuitem" aria-disabled="true" {...rest} className="px-3 py-2 text-sm text-gray-500 cursor-default">
      {children}
    </div>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="my-1 border-t border-gray-200" />;
}
