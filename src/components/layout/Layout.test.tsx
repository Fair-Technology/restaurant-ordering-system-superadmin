import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

// The shell renders the MSAL-aware sidebar; the drawer markup is what matters here.
vi.mock('@azure/msal-react', () => ({
  useMsal: () => ({ accounts: [], instance: { logoutRedirect: () => {} } }),
}));

import { Layout } from './Layout';

const render = () =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={['/content-reports']}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/content-reports" element={<p>queue</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

describe('Layout', () => {
  const html = render();

  it('renders the page content through the outlet', () => {
    expect(html).toContain('queue');
  });

  it('offers a mobile navigation toggle', () => {
    expect(html).toMatch(/aria-label="Open navigation"/);
  });

  it('offers an EN / DE language toggle on every breakpoint', () => {
    expect(html).toMatch(/aria-pressed="true"[^>]*>EN</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>DE</);
    expect(html).not.toMatch(/class="md:hidden flex items-center gap-2 mb-4"/);
  });

  it('gives each language button a tap target of 44x32px on phones and 36px tall from md up', () => {
    // Tailwind default scale: min-w-11 = 44px, min-h-8 = 32px, md:min-h-9 = 36px.
    const buttons = [...html.matchAll(/<button[^>]*aria-pressed[^>]*>/g)].map((m) => m[0]);
    expect(buttons).toHaveLength(2);
    for (const button of buttons) {
      expect(button).toMatch(/class="[^"]*\bmin-w-11\b/);
      expect(button).toMatch(/class="[^"]*\bmin-h-8\b/);
      expect(button).toMatch(/class="[^"]*\bmd:min-h-9\b/);
      expect(button).toMatch(/class="[^"]*\binline-flex\b[^"]*\bitems-center\b[^"]*\bjustify-center\b/);
      // No breakpoint may hide the toggle.
      expect(button).not.toMatch(/\b(?:\w+:)?hidden\b/);
    }
  });

  it('starts the sidebar off-canvas so it cannot squeeze the table on small screens', () => {
    expect(html).toMatch(/<aside[^>]*-translate-x-full/);
  });

  it('keeps the sidebar inline from the md breakpoint up', () => {
    expect(html).toMatch(/<aside[^>]*md:static/);
  });

  it('renders a skip link as the first focusable element, before the sidebar', () => {
    const link = html.indexOf('<a href="#main"');
    expect(link).toBeGreaterThanOrEqual(0);
    expect(link).toBeLessThan(html.indexOf('<aside'));
  });

  it('gives the skip link the correct text and the main landmark the matching id', () => {
    expect(html).toMatch(/<a[^>]*href="#main"[^>]*>Skip to content<\/a>/);
    expect(html).toMatch(/<main[^>]*\sid="main"/);
  });

  it('lets the main landmark receive programmatic focus without joining the tab order', () => {
    expect(html).toMatch(/<main[^>]*\stabindex="-1"/);
  });
});
