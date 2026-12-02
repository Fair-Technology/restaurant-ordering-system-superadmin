// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AuditEntry } from '../../services/api';
import { ShopActivitySection } from './ShopActivitySection';

const h = vi.hoisted(() => ({ data: undefined as unknown }));

vi.mock('../../services/api', () => ({
  useGetAuditEntriesQuery: () => ({ isLoading: false, isError: false, data: h.data }),
}));

const T0 = Date.parse('2026-11-30T16:00:00.000Z');

function entry(id: string, minutes: number, o: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id,
    shopId: 'shop-1',
    timestamp: new Date(T0 + minutes * 60_000).toISOString(),
    actorType: 'admin',
    actorId: 'actor-1',
    action: 'shop.busy_mode_changed',
    entityType: 'shop',
    entityId: 'shop-1',
    entityName: 'Ma Pasta',
    ...o,
  } as AuditEntry;
}

function setPage(entries: AuditEntry[], total = entries.length) {
  h.data = {
    entries,
    total,
    page: 1,
    pageSize: 20,
    actorLabels: { 'admin:actor-1': { label: 'Restaurant Admin', deleted: false } },
    actors: [],
  };
}

const run = (prefix: string, n: number, start = 0, o: Partial<AuditEntry> = {}) =>
  Array.from({ length: n }, (_, i) => entry(`${prefix}${i}`, start + i * 0.5, o));

const cards = () => document.querySelectorAll('.glass-card');

describe('ShopActivitySection grouping', () => {
  beforeEach(() => { h.data = undefined; });
  afterEach(cleanup);

  it('collapses 12 matching entries into one card and expands to 12 rows with times', () => {
    setPage(run('r', 12));
    render(<ShopActivitySection shopId="shop-1" />);
    expect(cards()).toHaveLength(1);
    expect(cards()[0].textContent).toContain('x12');
    expect(screen.queryAllByTestId('group-entry-row')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { expanded: false }));
    const rows = screen.getAllByTestId('group-entry-row');
    expect(rows).toHaveLength(12);
    expect(rows[0].textContent).toMatch(/^\d{2}:\d{2}/);
  });

  it('splits 5 + other + 5 into three cards', () => {
    setPage([...run('a', 5), entry('x', 3, { action: 'shop.update' }), ...run('b', 5, 4)]);
    render(<ShopActivitySection shopId="shop-1" />);
    expect(cards()).toHaveLength(3);
    const text = Array.from(cards()).map((c) => c.textContent ?? '');
    expect(text[0]).toContain('x5');
    expect(text[1]).not.toMatch(/x\d/);
    expect(text[2]).toContain('x5');
  });

  it('renders a pair as one group card', () => {
    setPage(run('p', 2));
    render(<ShopActivitySection shopId="shop-1" />);
    expect(cards()).toHaveLength(1);
    expect(cards()[0].textContent).toContain('x2');
  });

  it("shows each entry's own changes in an expanded group", () => {
    setPage([
      entry('c1', 0, { changes: [{ field: 'extraMinutes', from: 0, to: 10 }] }),
      entry('c2', 1, { changes: [{ field: 'extraMinutes', from: 10, to: 20 }] }),
      entry('c3', 2),
    ]);
    render(<ShopActivitySection shopId="shop-1" />);
    fireEvent.click(screen.getByRole('button'));
    const rows = screen.getAllByTestId('group-entry-row');
    expect(rows[0].textContent).toContain('0→10');
    expect(rows[1].textContent).toContain('10→20');
    expect(rows[1].textContent).not.toContain('0→10');
    expect(rows[2].textContent).not.toContain('→');
  });

  it('footer counts raw entries (data.total), not groups', () => {
    setPage(run('f', 12), 45);
    render(<ShopActivitySection shopId="shop-1" />);
    expect(cards()).toHaveLength(1);
    expect(screen.getByText(/Page 1 of 3 · 45 entries/)).toBeTruthy();
    cleanup();
    setPage(run('f', 12), 21);
    render(<ShopActivitySection shopId="shop-1" />);
    expect(screen.getByText(/21 entries/)).toBeTruthy();
  });

  it('a lone entry still uses the plain card (toggle only with changes)', () => {
    setPage([entry('s1', 0)]);
    const { unmount } = render(<ShopActivitySection shopId="shop-1" />);
    expect(cards()).toHaveLength(1);
    expect(cards()[0].textContent).not.toMatch(/x\d/);
    expect(screen.queryByRole('button', { expanded: false })).toBeNull();
    unmount();
    setPage([entry('s2', 0, { changes: [{ field: 'f', from: 1, to: 2 }] })]);
    render(<ShopActivitySection shopId="shop-1" />);
    expect(screen.getByRole('button', { expanded: false })).toBeTruthy();
  });

  it('header wraps on phones: no fixed-width classes on the group card', () => {
    setPage(run('w', 3));
    render(<ShopActivitySection shopId="shop-1" />);
    const html = cards()[0].outerHTML;
    // Ignore the chevron icon (w-4 h-4), the allowed min-w-0, and the entity Badge (a short one-line pill by design, with a w-1.5 dot).
    const layout = html
      .replace(/<svg[\s\S]*?<\/svg>/g, '')
      .replace(/<span[^>]*whitespace-nowrap rounded-full[^>]*>(?:<span[^>]*><\/span>)?[^<]*<\/span>/g, '')
      .replace(/min-w-0/g, '');
    expect(layout).not.toMatch(/class="[^"]*\b(?:w|min-w|max-w)-(?:\d|\[)/);
    expect(layout).not.toContain('whitespace-nowrap');
    expect(html).toContain('min-w-0');
  });
});
