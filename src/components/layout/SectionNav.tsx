interface SectionNavItem<K extends string> {
  key: K;
  title: string;
  group: string;
}

interface Props<K extends string> {
  sections: SectionNavItem<K>[];
  activeKey: K;
  onSelect: (key: K) => void;
  'aria-label'?: string;
}

/**
 * Section switcher. From `md` up: a vertical bordered panel with group headings, the selected row styled like
 * the main sidebar's active link. Below `md`: one horizontally scrolling row of pills (no group headings).
 * One set of buttons serves both layouts; only the classes change.
 */
export function SectionNav<K extends string>({ sections, activeKey, onSelect, 'aria-label': ariaLabel = 'Sections' }: Props<K>) {
  return (
    <nav
      aria-label={ariaLabel}
      className="mb-4 md:mb-0 md:w-56 md:flex-shrink-0 md:rounded-2xl md:border md:border-line md:bg-white md:p-2.5 md:shadow-sm"
    >
      <div className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:gap-px md:overflow-visible md:pb-0">
        {sections.map((s, i) => {
          const active = s.key === activeKey;
          const newGroup = i === 0 || sections[i - 1].group !== s.group;
          return (
            <div key={s.key} className="contents">
              {newGroup && i > 0 && <div className="hidden md:my-2 md:block md:border-t md:border-line-soft" aria-hidden="true" />}
              {newGroup && (
                <div className="hidden px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted md:block">
                  {s.group}
                </div>
              )}
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelect(s.key)}
                className={`h-9 flex-shrink-0 whitespace-nowrap rounded-full border px-3.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 md:flex md:h-auto md:min-h-9 md:items-start md:whitespace-normal md:rounded-[9px] md:border-transparent md:px-2.5 md:py-2 md:text-left md:leading-snug ${
                  active
                    ? 'border-ink bg-ink font-medium text-white md:bg-sand md:font-bold md:text-ink'
                    : 'border-line bg-white font-medium text-ink/80 hover:bg-cream hover:text-ink'
                }`}
              >
                {s.title}
              </button>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
