import { useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Sidebar } from './Sidebar';
import { SkipLink } from './SkipLink';

export function Layout() {
  const { t, i18n } = useTranslation('legal');
  const [navOpen, setNavOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const wasNavOpenRef = useRef(false);

  // Restore focus to the hamburger trigger when the drawer closes (Escape, backdrop, or close button).
  useEffect(() => {
    if (wasNavOpenRef.current && !navOpen) menuButtonRef.current?.focus();
    wasNavOpenRef.current = navOpen;
  }, [navOpen]);

  // Escape closes the mobile drawer, matching the rest of the app's modal behaviour.
  useEffect(() => {
    if (!navOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [navOpen]);

  return (
    <div className="flex min-h-screen">
      <SkipLink />
      <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />

      {/* Backdrop only exists while the drawer is open below md. */}
      {navOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setNavOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
        />
      )}

      <main id="main" tabIndex={-1} className="flex-1 min-w-0 px-4 pt-[22px] pb-7 sm:px-7 focus:outline-none">
        {/* Top bar: the menu button is mobile-only (the sidebar is a drawer below md); the language toggle is always visible. */}
        <div className="flex items-center gap-2 mb-4">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setNavOpen(true)}
            aria-label="Open navigation"
            aria-expanded={navOpen}
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-ink hover:bg-cream focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Menu className="w-5 h-5" />
          </button>
          {/* Only Shops list/panel, Legal terms, legal section and this layout are translated today
              (useTranslation('legal')) — the sidebar and most other pages are still English-only even
              when DE is selected. Translating them is a deliberate follow-up, not done here. */}
          <div role="group" aria-label={t('language')} className="ml-auto inline-flex overflow-hidden rounded-full border border-line bg-white text-xs font-semibold">
            {(['en', 'de'] as const).map((lng) => {
              const active = i18n.resolvedLanguage === lng;
              return (
                <button
                  key={lng}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void i18n.changeLanguage(lng)}
                  className={`inline-flex min-h-8 min-w-11 items-center justify-center px-2.5 md:min-h-9 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${active ? 'bg-accent text-white' : 'text-ink hover:bg-cream'}`}
                >
                  {lng.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
