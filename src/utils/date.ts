// Shared formatter so the app never shows an ambiguous numeric date like 02/10/2026.

export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Like formatDate but without the year ("1 Dec"), for width-constrained spots. */
export const formatDateShort = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** "16:03" — 24h, no seconds. */
export const formatTimeOnly = (iso: string): string =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** "30 Nov 2026, 16:03" when start and end fall in the same minute, else
 *  "30 Nov 2026, 16:03–16:04". Date portion always comes from startIso. */
export const formatDateTimeRange = (startIso: string, endIso: string): string => {
  const date = formatDate(startIso);
  const t1 = formatTimeOnly(startIso);
  const t2 = formatTimeOnly(endIso);
  return t1 === t2 ? `${date}, ${t1}` : `${date}, ${t1}–${t2}`;
};

export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** 'YYYY-MM' -> 'November 2026'. Falls back to the raw key if it isn't a valid period. */
export const formatPeriodLabel = (periodKey: string): string => {
  const m = /^(\d{4})-(\d{2})$/.exec(periodKey);
  const name = m ? MONTH_NAMES[Number(m[2]) - 1] : undefined;
  return m && name ? `${name} ${m[1]}` : periodKey;
};

/** From this many full days waiting, a received content report is shown as overdue. */
export const REPORT_AGE_WARNING_DAYS = 7;

/**
 * Calendar-day age of an ISO timestamp in the browser's local time zone (the same
 * zone the page already shows dates in), or null when the input is missing/invalid.
 * Clamped to >= 0 so a clock-skewed future timestamp still reads "today" instead of
 * a negative number.
 */
export function daysSince(iso: string | null | undefined, now: Date = new Date()): number | null {
  if (!iso) return null;
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return null;
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const DAY_MS = 24 * 60 * 60 * 1000;
  return Math.max(0, Math.round((startOfDay(now) - startOfDay(then)) / DAY_MS));
}

/** "today" / "waiting 1 day" / "waiting N days". Wording is our own target, not a legal deadline. */
export function formatWaiting(days: number): string {
  if (days === 0) return 'today';
  return `waiting ${days} ${days === 1 ? 'day' : 'days'}`;
}

/** Like formatWaiting but without the leading "waiting" word, for use after a "Waiting" label
 * (e.g. "Waiting: 3 days") so the word isn't duplicated. */
export function formatWaitingBare(days: number): string {
  if (days === 0) return 'today';
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

export const isOverdueWaiting = (days: number): boolean => days >= REPORT_AGE_WARNING_DAYS;
