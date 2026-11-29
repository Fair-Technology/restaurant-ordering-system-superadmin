import { describe, expect, it } from 'vitest';
import { summarizeReferenceListChanges, type ReferenceListsUpdateBody } from './reference-lists-diff';

const base = (): ReferenceListsUpdateBody => ({
  allergens: [{ id: 'gluten', labels: { de: 'Gluten', en: 'Gluten' }, isActive: true }],
  additives: [{ id: 'a1', code: 1, labels: { de: 'Farbstoff', en: 'Colouring' }, isActive: true }],
  taxClasses: [
    { id: 'std', labels: { de: 'Standard', en: 'Standard' }, isActive: true },
    { id: 'red', labels: { de: 'Ermäßigt', en: 'Reduced' }, isActive: true },
  ],
  defaultTaxClassId: 'std',
  taxRates: [],
});

describe('summarizeReferenceListChanges', () => {
  it('is empty for a no-op', () => {
    expect(summarizeReferenceListChanges(base(), base())).toEqual([]);
  });

  it('reports added trailing rows by English label, then German, then id', () => {
    const after = base();
    after.allergens.push({ id: 'nuts', labels: { de: 'Nüsse', en: 'Nuts' }, isActive: true });
    after.taxClasses.push({ id: 'zero', labels: { de: 'Null', en: '' }, isActive: true });
    after.additives.push({ id: 'a9', code: 9, labels: { de: '', en: '' }, isActive: true });
    expect(summarizeReferenceListChanges(base(), after)).toEqual([
      '+ Added allergen: Nuts',
      '+ Added additive: a9',
      '+ Added tax class: Null',
    ]);
  });

  it('reports label, active and code changes against the original label', () => {
    const after = base();
    after.allergens[0] = { ...after.allergens[0], labels: { de: 'Gluten!', en: 'Wheat' }, isActive: false };
    after.additives[0] = { ...after.additives[0], code: 2, isActive: true };
    after.taxClasses[1] = { ...after.taxClasses[1], isActive: false };
    expect(summarizeReferenceListChanges(base(), after)).toEqual([
      'Allergen "Gluten": English label changed to "Wheat"',
      'Allergen "Gluten": German label changed to "Gluten!"',
      'Allergen "Gluten": Deactivated',
      'Additive "Colouring": No. changed to 2',
      'Tax class "Reduced": Deactivated',
    ]);
    const before = base();
    before.allergens[0].isActive = false;
    expect(summarizeReferenceListChanges(before, base())).toEqual(['Allergen "Gluten": Reactivated']);
  });

  it('reports a default tax class change', () => {
    const after = { ...base(), defaultTaxClassId: 'red' };
    expect(summarizeReferenceListChanges(base(), after)).toEqual(['Default tax class changed to "Reduced".']);
  });

  it('reports new trailing tax rates', () => {
    const after = base();
    after.taxRates.push({
      taxClassId: 'std',
      fulfilmentMode: 'delivery',
      rateBasisPoints: 1900,
      effectiveFrom: '2026-12-31T23:00:00.000Z',
    });
    expect(summarizeReferenceListChanges(base(), after, 'DE')).toEqual([
      '+ Added tax rate: Standard · Delivery · 19% from 1 Jan 2027',
    ]);
  });
});
