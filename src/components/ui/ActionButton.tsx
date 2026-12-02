import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
import { FOCUS_RING } from '../layout/pageStyles';

type ActionButtonProps<C extends ElementType> = {
  /** Element or component to render (`Link`, `'a'`, …). Defaults to `'button'`. */
  as?: C;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<C>, 'as' | 'disabled' | 'className' | 'children'>;

const BASE = `inline-flex items-center justify-center gap-1 rounded-full py-[5px] px-[14px] min-h-11 md:min-h-8 text-[13px] font-semibold text-center transition-colors ${FOCUS_RING}`;
const ENABLED = 'bg-[#e0e7ff] text-[#312e81] hover:bg-[#c7d2fe]';
const DISABLED = 'bg-gray-200 text-gray-400 cursor-not-allowed';

/**
 * Soft indigo pill for actions that navigate or trigger a handler (the pale sibling of `MyButton`).
 * When disabled it is always a real `<button disabled>`, whatever `as` was given. Callers pass the arrow icon as a child.
 */
export function ActionButton<C extends ElementType = 'button'>({
  as,
  disabled = false,
  className = '',
  children,
  ...rest
}: ActionButtonProps<C>) {
  if (disabled) {
    // Only accessibility/test attributes carry over; link props (to, href, …) make no sense on a disabled button.
    const passthrough = Object.fromEntries(
      Object.entries(rest).filter(([k]) => k.startsWith('aria-') || k.startsWith('data-')),
    );
    return (
      <button type="button" disabled {...passthrough} className={`${BASE} ${DISABLED} ${className}`.trim()}>
        {children}
      </button>
    );
  }
  const Component: ElementType = as ?? 'button';
  const props: Record<string, unknown> = { ...rest };
  if (Component === 'button' && props.type === undefined) props.type = 'button';
  return (
    <Component {...props} className={`${BASE} ${ENABLED} ${className}`.trim()}>
      {children}
    </Component>
  );
}
