import type { PlanLimit } from '../services/api';
import { limitKeyLabel, limitLabel } from './subscription-override';

export interface PlanFormValues {
  name: string;
  isVisible: boolean;
  sortOrder: number;
  limits: PlanLimit[];
}

const yesNo = (v: boolean) => (v ? 'Yes' : 'No');

/** Plain-words list of what saving the plan would change (empty when nothing differs). */
export function summarizePlanChanges(before: PlanFormValues, after: PlanFormValues): string[] {
  const lines: string[] = [];
  if (before.name !== after.name) lines.push(`Name: "${before.name}" → "${after.name}"`);
  if (before.isVisible !== after.isVisible) {
    lines.push(`Visible in plan selector: ${yesNo(before.isVisible)} → ${yesNo(after.isVisible)}`);
  }
  if (before.sortOrder !== after.sortOrder) lines.push(`Sort order: ${before.sortOrder} → ${after.sortOrder}`);

  const was = new Map(before.limits.map((l) => [l.key, l.value]));
  const now = new Map(after.limits.map((l) => [l.key, l.value]));
  for (const [key, value] of now) {
    if (!was.has(key)) lines.push(`+ Added limit: ${limitKeyLabel(key)} = ${limitLabel(value)}`);
    else if (was.get(key) !== value) {
      lines.push(`${limitKeyLabel(key)}: ${limitLabel(was.get(key)!)} → ${limitLabel(value)}`);
    }
  }
  for (const key of was.keys()) {
    if (!now.has(key)) lines.push(`− Removed limit: ${limitKeyLabel(key)}`);
  }
  return lines;
}
