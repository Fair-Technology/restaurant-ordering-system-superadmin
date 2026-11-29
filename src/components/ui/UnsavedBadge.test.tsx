import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { UnsavedBadge } from './UnsavedBadge';

describe('UnsavedBadge', () => {
  it('shows "Not saved yet" as a polite status when shown', () => {
    const html = renderToStaticMarkup(<UnsavedBadge show />);
    expect(html).toContain('Not saved yet');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
  });

  it('renders nothing when hidden', () => {
    expect(renderToStaticMarkup(<UnsavedBadge show={false} />)).toBe('');
  });
});
