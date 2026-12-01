import type { ShopLegalSummaryDto } from '../services/api';
import { daysSince } from '../utils/date';

/** Framework-free derivation of what the Shops list and the shop panel show about legal acceptance. */

export type LegalDocKey = 'dpa' | 'privacyNotice' | 'platformTerms';
export const LEGAL_DOC_KEYS: readonly LegalDocKey[] = ['dpa', 'privacyNotice', 'platformTerms'];

export type LegalFilter = 'all' | 'open' | 'overdue';

/** Reads the `legal` URL param; anything but the two exact filter values is 'all'. */
export const parseLegalFilter = (value: string | null): LegalFilter =>
  value === 'open' || value === 'overdue' ? value : 'all';

type DocSummary = ShopLegalSummaryDto['dpa'];

export type LegalBadge =
  | { kind: 'overdue'; since: string | null }
  | { kind: 'waiting'; from: string | null }
  /** Offline for another reason (owner pause / platform takedown) with an unaccepted document, but no deadline has passed. No date to show. */
  | { kind: 'notAccepted' };

export type LegalDocState =
  | { kind: 'accepted'; version: string; at: string | null }
  | { kind: 'waiting'; from: string | null }
  | { kind: 'overdue'; since: string | null }
  | { kind: 'notAccepted' }
  /** `open`: it does need acceptance but no grace date exists; otherwise there is simply nothing to accept. */
  | { kind: 'neverAccepted'; open: boolean }
  | { kind: 'notPublished' }
  | { kind: 'unavailable' };

export interface LegalDocRow {
  key: LegalDocKey;
  state: LegalDocState;
}

/** 'YYYY-MM-DD' strings sort chronologically; null when there are none. */
const earliest = (dates: (string | null)[]): string | null => {
  const present = dates.filter((d): d is string => !!d).sort();
  return present[0] ?? null;
};

export function legalDocState(key: LegalDocKey, summary: ShopLegalSummaryDto): LegalDocState {
  const doc: DocSummary = summary[key];
  if (key === 'privacyNotice' && summary.privacyNotice.unavailable) return { kind: 'unavailable' };
  if (key === 'platformTerms' && doc.currentVersion === null) return { kind: 'notPublished' };
  // `blocking` alone also holds for a shop offline for an unrelated reason; only `overdueSince` means a real deadline passed.
  if (doc.blocking) return doc.overdueSince ? { kind: 'overdue', since: doc.overdueSince } : { kind: 'notAccepted' };
  if (doc.needsAcceptance) {
    if (doc.appliesFrom) return { kind: 'waiting', from: doc.appliesFrom };
    // An older version was accepted and a new one is pending without a grace date.
    return doc.acceptedVersion === null ? { kind: 'neverAccepted', open: true } : { kind: 'waiting', from: null };
  }
  if (doc.acceptedVersion !== null) return { kind: 'accepted', version: doc.acceptedVersion, at: doc.acceptedAt };
  return { kind: 'neverAccepted', open: false };
}

/** The three documents with their display state, in fixed order (panel). */
export function legalDocRows(summary: ShopLegalSummaryDto): LegalDocRow[] {
  return LEGAL_DOC_KEYS.map((key) => ({ key, state: legalDocState(key, summary) }));
}

/** Worst case wins: overdue, then waiting/due, then notAccepted, then nothing (list row). */
export function legalBadge(summary: ShopLegalSummaryDto | undefined): LegalBadge | null {
  if (!summary) return null;
  const states = legalDocRows(summary).map((r) => r.state);
  const overdue = states.filter((s): s is Extract<LegalDocState, { kind: 'overdue' }> => s.kind === 'overdue');
  if (overdue.length > 0) return { kind: 'overdue', since: earliest(overdue.map((s) => s.since)) };
  const open = states.filter(
    (s) => s.kind === 'waiting' || (s.kind === 'neverAccepted' && s.open),
  );
  if (open.length > 0) {
    return { kind: 'waiting', from: earliest(open.map((s) => (s.kind === 'waiting' ? s.from : null))) };
  }
  if (states.some((s) => s.kind === 'notAccepted')) return { kind: 'notAccepted' };
  return null;
}

export type LegalPanelStatus =
  | { kind: 'overdue'; count: number }
  | { kind: 'due'; count: number }
  | { kind: 'notAccepted'; count: number }
  | { kind: 'upToDate' };

/** One-line summary for the panel nav; null while the summary is unknown. */
export function legalPanelStatus(summary: ShopLegalSummaryDto | undefined): LegalPanelStatus | null {
  if (!summary) return null;
  const states = legalDocRows(summary).map((r) => r.state);
  const overdue = states.filter((s) => s.kind === 'overdue').length;
  if (overdue > 0) return { kind: 'overdue', count: overdue };
  const due = states.filter((s) => s.kind === 'waiting' || (s.kind === 'neverAccepted' && s.open)).length;
  if (due > 0) return { kind: 'due', count: due };
  const notAccepted = states.filter((s) => s.kind === 'notAccepted').length;
  return notAccepted > 0 ? { kind: 'notAccepted', count: notAccepted } : { kind: 'upToDate' };
}

/** Date-only 'YYYY-MM-DD' to an ISO string `formatDate` renders on the same calendar day in any time zone. */
export const dateOnlyToIso = (d: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T12:00:00` : d);

/** Whole calendar days (local time zone) from a 'YYYY-MM-DD' overdue-since date to `now`, never negative; null when absent or invalid. */
export const daysOverdue = (since: string | null, now: Date = new Date()): number | null =>
  since ? daysSince(dateOnlyToIso(since), now) : null;

/** Pill colours for the list badge, same palette as STATUS_STYLE. */
export const LEGAL_BADGE_STYLE: Record<LegalBadge['kind'], string> = {
  waiting: 'bg-amber-100 text-amber-700',
  notAccepted: 'bg-amber-100 text-amber-700',
  overdue: 'bg-red-100 text-red-700',
};

export function matchesLegalFilter(summary: ShopLegalSummaryDto | undefined, filter: LegalFilter): boolean {
  if (filter === 'all') return true;
  if (!summary) return false;
  // 'overdue' is recomputed per document: the DTO's hasOverdueItems is also true for a not-accepted doc on an offline shop.
  return filter === 'open' ? summary.hasOpenItems : legalBadge(summary)?.kind === 'overdue';
}
