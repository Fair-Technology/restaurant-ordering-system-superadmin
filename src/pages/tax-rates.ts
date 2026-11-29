import type { FulfilmentMode, TaxRateRow } from '../services/api';

export const FULFILMENT_MODES: FulfilmentMode[] = ['collection', 'delivery', 'dine_in'];

/** "19" (percent) -> 1900 basis points. No range check here; the backend enforces 0..10000. */
export function percentToBasisPoints(pct: string): number {
  return Math.round(Number(pct) * 100);
}

export function formatBasisPoints(bp: number): string {
  return `${(bp / 100).toFixed(2)}%`;
}

/** Time zone used to anchor a country's tax-rate "starts on" dates at local midnight.
 *  Keep this list to countries actually onboarded; an unmapped code falls back to UTC
 *  (reference-lists country codes are free-typed by the superadmin, see ReferenceListsPage). */
const COUNTRY_TIME_ZONES: Record<string, string> = {
  DE: 'Europe/Berlin',
  AT: 'Europe/Vienna',
  CH: 'Europe/Zurich',
  GB: 'Europe/London',
  IE: 'Europe/Dublin',
  FR: 'Europe/Paris',
  IT: 'Europe/Rome',
  ES: 'Europe/Madrid',
  NL: 'Europe/Amsterdam',
  BE: 'Europe/Brussels',
  LU: 'Europe/Luxembourg',
  PL: 'Europe/Warsaw',
  PT: 'Europe/Lisbon',
  DK: 'Europe/Copenhagen',
  SE: 'Europe/Stockholm',
  NO: 'Europe/Oslo',
  FI: 'Europe/Helsinki',
};

export function timeZoneForCountry(countryCode: string): string {
  return COUNTRY_TIME_ZONES[countryCode.toUpperCase()] ?? 'UTC';
}

// Everything below uses Intl with an explicit `timeZone`, so results never depend on the
// browser's (or test runner's) own time zone.

/** Offset (ms) of `timeZone` from UTC at the instant `at`: local wall-clock read as if UTC, minus `at`. */
function zoneOffsetMs(at: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(at));
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const asUtc = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'));
  return asUtc - Math.floor(at / 1000) * 1000;
}

/** The UTC instant (ISO string) at which the wall clock in `timeZone` reads midnight on `dateOnly` ('YYYY-MM-DD'). */
export function localMidnightUtcIso(dateOnly: string, timeZone: string): string {
  const [y, m, d] = dateOnly.split('-').map(Number);
  const wall = Date.UTC(y, m - 1, d);
  // Two passes so a DST change between the guess and the real instant is corrected.
  const first = wall - zoneOffsetMs(wall, timeZone);
  const corrected = wall - zoneOffsetMs(first, timeZone);
  return new Date(corrected).toISOString();
}

/** Whether `iso` is exactly local midnight (00:00) in `timeZone`. */
export function isLocalMidnight(iso: string, timeZone: string): boolean {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return Number(get('hour')) % 24 === 0 && Number(get('minute')) === 0;
}

/** "1 Jan 2026" in `timeZone`; "1 Jan 2026, 10:00" when the instant isn't exactly local midnight there. */
export function formatEffectiveFrom(iso: string, timeZone: string): string {
  const date = new Date(iso);
  const datePart = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
  if (isLocalMidnight(iso, timeZone)) return datePart;
  const timePart = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
  return `${datePart}, ${timePart}`;
}

/**
 * The rows the "Add rate" form appends: one per fulfilment mode ('all' = all three), or null
 * when a field is missing. `startsOn` is a date-only value ('YYYY-MM-DD'); `effectiveFrom` is
 * 00:00 on that date in the country's time zone (not the browser's), DST-correct.
 */
export function buildTaxRateRows(input: {
  taxClassId: string;
  mode: FulfilmentMode | 'all';
  pct: string;
  startsOn: string;
  countryCode: string;
}): TaxRateRow[] | null {
  const { taxClassId, mode, pct, startsOn, countryCode } = input;
  if (!taxClassId || !pct || !startsOn || !countryCode) return null;
  const modes: FulfilmentMode[] = mode === 'all' ? FULFILMENT_MODES : [mode];
  const rateBasisPoints = percentToBasisPoints(pct);
  const effectiveFrom = localMidnightUtcIso(startsOn, timeZoneForCountry(countryCode));
  return modes.map((fulfilmentMode) => ({ taxClassId, fulfilmentMode, rateBasisPoints, effectiveFrom }));
}
