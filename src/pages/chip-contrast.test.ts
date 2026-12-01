import { describe, expect, it } from 'vitest';
import { LEGAL_BADGE_STYLE } from './shop-legal';
import { STATUS_STYLE } from './shop-status';

describe('tinted chip contrast classes', () => {
  it('offline-platform chip uses text-red-700 on bg-red-100', () => {
    expect(STATUS_STYLE['offline-platform']).toBe('bg-red-100 text-red-700');
  });
  it('overdue legal chip uses text-red-700 on bg-red-100', () => {
    expect(LEGAL_BADGE_STYLE.overdue).toBe('bg-red-100 text-red-700');
  });
});
