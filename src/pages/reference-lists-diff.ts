import type { ReferenceListsResultDto } from '../services/api';
import { formatBasisPoints, formatEffectiveFrom, timeZoneForCountry } from './tax-rates';

/** The backend declares no request DTO for this PUT, so the body is derived from the response DTO. */
export type ReferenceListsUpdateBody = Pick<
  ReferenceListsResultDto,
  'allergens' | 'additives' | 'taxClasses' | 'defaultTaxClassId' | 'taxRates'
>;

const MODE_NAMES: Record<string, string> = { collection: 'Collection', delivery: 'Delivery', dine_in: 'Dine-in' };

type Row = ReferenceListsUpdateBody['allergens'][number] & { code?: number };

/**
 * Plain-words list of what saving the lists would change. Rows are compared by index: existing
 * rows are never reordered and new rows are only appended.
 */
export function summarizeReferenceListChanges(
  before: ReferenceListsUpdateBody,
  after: ReferenceListsUpdateBody,
  countryCode = 'DE',
): string[] {
  const lines: string[] = [];
  const lists = [
    { name: 'allergen', before: before.allergens as Row[], after: after.allergens as Row[] },
    { name: 'additive', before: before.additives as Row[], after: after.additives as Row[] },
    { name: 'tax class', before: before.taxClasses as Row[], after: after.taxClasses as Row[] },
  ];
  for (const list of lists) {
    list.after.forEach((row, idx) => {
      const old = list.before[idx];
      if (!old) {
        lines.push(`+ Added ${list.name}: ${row.labels.en || row.labels.de || row.id}`);
        return;
      }
      const label = `${list.name[0].toUpperCase()}${list.name.slice(1)} "${old.labels.en || old.id}"`;
      if (old.labels.en !== row.labels.en) lines.push(`${label}: English label changed to "${row.labels.en}"`);
      if (old.labels.de !== row.labels.de) lines.push(`${label}: German label changed to "${row.labels.de}"`);
      if (old.code !== row.code && list.name === 'additive') lines.push(`${label}: No. changed to ${row.code}`);
      if (old.isActive !== row.isActive) lines.push(`${label}: ${row.isActive ? 'Reactivated' : 'Deactivated'}`);
    });
  }

  if (before.defaultTaxClassId !== after.defaultTaxClassId) {
    const cls = after.taxClasses.find((c) => c.id === after.defaultTaxClassId);
    lines.push(`Default tax class changed to "${cls?.labels.en || after.defaultTaxClassId}".`);
  }

  const timeZone = timeZoneForCountry(countryCode);
  for (const rate of after.taxRates.slice(before.taxRates.length)) {
    const cls = after.taxClasses.find((c) => c.id === rate.taxClassId);
    const mode = MODE_NAMES[rate.fulfilmentMode] ?? rate.fulfilmentMode;
    lines.push(
      `+ Added tax rate: ${cls?.labels.en || rate.taxClassId} · ${mode} · ${formatBasisPoints(rate.rateBasisPoints).replace(/\.00%$/, '%')} from ${formatEffectiveFrom(rate.effectiveFrom, timeZone)}`,
    );
  }
  return lines;
}
