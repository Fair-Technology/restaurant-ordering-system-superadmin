import { describe, expect, it } from 'vitest';
import { STATUS_VARIANT } from './shop-status';

describe('shop status chip variants', () => {
  it('maps each status kind to its Badge variant', () => {
    expect(STATUS_VARIANT).toEqual({
      online: 'success',
      'offline-owner': 'warning',
      'offline-legal': 'attention',
      'offline-platform': 'danger',
    });
  });
});
