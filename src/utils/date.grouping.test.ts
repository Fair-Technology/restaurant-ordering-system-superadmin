import { describe, expect, it } from 'vitest';
import { formatDateTimeRange, formatTimeOnly } from './date';

// Local-time constructors keep the expectations timezone-independent.
const local = (d: number, h: number, m: number, s = 0) => new Date(2026, 10, d, h, m, s).toISOString();

describe('formatTimeOnly', () => {
  it('is 24h with no seconds', () => {
    expect(formatTimeOnly(local(30, 16, 3, 45))).toBe('16:03');
    expect(formatTimeOnly(local(30, 9, 5))).toBe('09:05');
  });
});

describe('formatDateTimeRange', () => {
  it('uses an en-dash range when minutes differ', () => {
    expect(formatDateTimeRange(local(30, 16, 3), local(30, 16, 4))).toBe('30 Nov 2026, 16:03–16:04');
  });

  it('collapses to one time when both are in the same minute', () => {
    expect(formatDateTimeRange(local(30, 16, 3, 5), local(30, 16, 3, 50))).toBe('30 Nov 2026, 16:03');
  });

  it('takes the date from startIso', () => {
    expect(formatDateTimeRange(local(30, 23, 58), new Date(2026, 11, 1, 0, 2).toISOString())).toBe('30 Nov 2026, 23:58–00:02');
  });
});
