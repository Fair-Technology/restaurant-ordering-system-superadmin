// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));
vi.mock('../services/api', () => ({
  useGetShopByIdQuery: () => ({ data: undefined }),
  useGetSystemConfigQuery:() => ({ data: undefined }),
  useUpdateSystemConfigMutation: () => [vi.fn(), { isLoading: false }],
  useLazyPreviewAuditLogRetentionQuery: () => [vi.fn()],
}));

import { SettingsPage } from './SettingsPage';

describe('SettingsPage layout', () => {
  afterEach(cleanup);
  it('caps the settings card at the Legal page content width, left-aligned', () => {
    const { container } = render(<SettingsPage />);
    const card = container.querySelector('.glass-card');
    expect(card?.className).toContain('max-w-[720px]');
    expect(card?.className).not.toContain('mx-auto');
  });
});
