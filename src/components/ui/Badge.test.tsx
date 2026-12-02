import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Badge, type BadgeVariant } from './Badge';

const VARIANTS: BadgeVariant[] = ['success', 'warning', 'danger', 'info', 'neutral', 'attention'];

const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('Badge', () => {
  it.each(VARIANTS)('renders the %s label', (variant) => {
    expect(renderToStaticMarkup(<Badge variant={variant}>Label {variant}</Badge>)).toContain(`Label ${variant}`);
  });

  it('renders a decorative dot by default', () => {
    const html = renderToStaticMarkup(<Badge variant="success">Active</Badge>);
    expect(html).toContain('data-testid="badge-dot"');
    expect(html).toContain('aria-hidden="true"');
  });

  it('can suppress the dot', () => {
    expect(renderToStaticMarkup(<Badge variant="success" dot={false}>Active</Badge>)).not.toContain('badge-dot');
  });

  it('passes data-testid and title through', () => {
    const html = renderToStaticMarkup(<Badge variant="info" data-testid="my-badge" title="Hello">X</Badge>);
    expect(html).toContain('data-testid="my-badge"');
    expect(html).toContain('title="Hello"');
  });

  it.each(VARIANTS)('%s text on its tint meets WCAG AA (4.5:1)', (variant) => {
    const html = renderToStaticMarkup(<Badge variant={variant}>x</Badge>);
    const bg = html.match(/bg-\[(#[0-9a-f]{6})\]/)![1];
    const text = html.match(/text-\[(#[0-9a-f]{6})\]/)![1];
    expect(contrast(bg, text)).toBeGreaterThanOrEqual(4.5);
  });
});
