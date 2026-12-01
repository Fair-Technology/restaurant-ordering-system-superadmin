import type { AuditEntry } from '../../services/api';

export interface ActivityGroup {
  entries: AuditEntry[]; // original order, length >= 1
  startIso: string; // earliest timestamp in the group
  endIso: string; // latest timestamp in the group
}

export const ACTIVITY_GROUP_WINDOW_MS = 10 * 60 * 1000;

/** Earliest/latest timestamp by Date value (never by position or string compare). */
export function timestampRange(entries: AuditEntry[]): { startIso: string; endIso: string } {
  let start = entries[0].timestamp;
  let end = entries[0].timestamp;
  for (const e of entries) {
    if (new Date(e.timestamp).getTime() < new Date(start).getTime()) start = e.timestamp;
    if (new Date(e.timestamp).getTime() > new Date(end).getTime()) end = e.timestamp;
  }
  return { startIso: start, endIso: end };
}

function sameChain(a: AuditEntry, b: AuditEntry): boolean {
  return (
    a.actorType === b.actorType &&
    a.actorId === b.actorId &&
    a.action === b.action &&
    a.entityType === b.entityType &&
    a.entityId === b.entityId &&
    Math.abs(new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()) <= ACTIVITY_GROUP_WINDOW_MS
  );
}

/** Collapses consecutive same actor+action+entity entries (each within 10 min of the previous one). */
export function groupActivityEntries(entries: AuditEntry[]): ActivityGroup[] {
  const runs: AuditEntry[][] = [];
  for (const entry of entries) {
    const current = runs[runs.length - 1];
    if (current && sameChain(entry, current[current.length - 1])) current.push(entry);
    else runs.push([entry]);
  }
  return runs.map((run) => ({ entries: run, ...timestampRange(run) }));
}
