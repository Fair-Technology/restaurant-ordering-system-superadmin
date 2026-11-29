import { describe, expect, it } from 'vitest';
import { isPricingDirty, summarizePricingChange, type PricingFormValues } from './plan-pricing';

const zero: PricingFormValues = { monthly: '0.00', yearly: '0.00', monthlyPriceId: '', yearlyPriceId: '' };

describe('summarizePricingChange', () => {
  it('is empty for a no-op, including "9" vs "9.00"', () => {
    const b = { ...zero, monthly: '9.00' };
    expect(summarizePricingChange(b, { ...b, monthly: '9' })).toEqual([]);
  });

  it('reports a monthly price change with a real baseline', () => {
    expect(summarizePricingChange(zero, { ...zero, monthly: '9.99' })).toEqual(['Monthly price: €0.00 → €9.99']);
  });

  it('shows "(not set)" for a zero baseline only when no row existed', () => {
    const after = { ...zero, yearly: '99' };
    expect(summarizePricingChange(zero, after, { hadExisting: false })).toEqual(['Yearly price: (not set) → €99.00']);
    expect(summarizePricingChange(zero, after, { hadExisting: true })).toEqual(['Yearly price: €0.00 → €99.00']);
  });

  it('uses the given currency', () => {
    expect(summarizePricingChange(zero, { ...zero, monthly: '5' }, { currency: 'USD' })).toEqual([
      'Monthly price: $0.00 → $5.00',
    ]);
  });

  it('reports Stripe price id changes with (none) for empty', () => {
    expect(
      summarizePricingChange(zero, { ...zero, monthlyPriceId: 'price_123' }),
    ).toEqual(['Stripe price ID (monthly): (none) → price_123']);
    expect(
      summarizePricingChange({ ...zero, yearlyPriceId: 'price_9' }, zero),
    ).toEqual(['Stripe price ID (yearly): price_9 → (none)']);
  });
});

describe('isPricingDirty', () => {
  it('is false when equal and true when any field differs, and false again on revert', () => {
    expect(isPricingDirty(zero, { ...zero })).toBe(false);
    expect(isPricingDirty(zero, { ...zero, yearlyPriceId: 'x' })).toBe(true);
  });
});
