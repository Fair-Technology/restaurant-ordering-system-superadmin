import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Link } from 'react-router-dom';
import { ActionButton } from './ActionButton';

describe('ActionButton', () => {
  it('renders a button with the soft indigo pill styling by default', () => {
    const html = renderToStaticMarkup(<ActionButton>Go</ActionButton>);
    expect(html).toMatch(/^<button[^>]*type="button"/);
    expect(html).toContain('e0e7ff');
    expect(html).toContain('312e81');
    expect(html).toContain('hover:bg-[#c7d2fe]');
    expect(html).toContain('rounded-full');
    expect(html).toContain('min-h-11 md:min-h-8');
    expect(html).toContain('>Go</button>');
  });

  it('renders a link when given as={Link}', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ActionButton as={Link} to="/shops">View all</ActionButton>
      </MemoryRouter>,
    );
    expect(html).toMatch(/^<a[^>]*href="\/shops"/);
    expect(html).toContain('View all');
    expect(html).toContain('e0e7ff');
  });

  it('renders a plain anchor when given as="a"', () => {
    const html = renderToStaticMarkup(<ActionButton as="a" href="/x">Go</ActionButton>);
    expect(html).toMatch(/^<a[^>]*href="\/x"/);
  });

  it('renders a real disabled grey button even when as={Link} is passed', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ActionButton as={Link} to="/shops" disabled>Nope</ActionButton>
      </MemoryRouter>,
    );
    expect(html).toMatch(/^<button[^>]*type="button"/);
    expect(html).toMatch(/<button[^>]*disabled/);
    expect(html).not.toContain('href');
    expect(html).toContain('bg-gray-200');
    expect(html).toContain('text-gray-400');
    expect(html).toContain('cursor-not-allowed');
    expect(html).not.toContain('hover:bg-[#c7d2fe]');
    expect(html).not.toContain('tabindex');
  });

  it('includes the shared focus ring', () => {
    const html = renderToStaticMarkup(<ActionButton>Go</ActionButton>);
    expect(html).toContain('focus-visible:ring-2');
    expect(html).toContain('focus-visible:ring-accent');
  });

  it('lets long labels wrap inside the pill', () => {
    const html = renderToStaticMarkup(<ActionButton>A very long label</ActionButton>);
    expect(html).not.toContain('whitespace-nowrap');
  });
});
