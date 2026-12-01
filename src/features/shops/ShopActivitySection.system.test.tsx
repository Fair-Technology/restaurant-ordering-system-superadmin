// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AuditEntry } from '../../services/api';
import { AuditEntryCard } from './ShopActivitySection';

// The generated API client imports the MSAL config; AuditEntryCard never calls the query hook.
vi.mock('../../services/api', () => ({ useGetAuditEntriesQuery: vi.fn() }));

function entry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: 'a1',
    shopId: 'shop-1',
    timestamp: '2026-11-13T10:30:00.000Z',
    actorType: 'system',
    actorId: 'legalTakedown',
    action: 'shop.legal_takedown',
    entityType: 'shop',
    entityId: 'shop-1',
    entityName: 'Corner Cafe',
    ...overrides,
  };
}

afterEach(cleanup);

describe('AuditEntryCard — system actor', () => {
  it('shows the label, and reveals the job id only after expanding', () => {
    render(<AuditEntryCard entry={entry()} actorLabel="System" />);
    expect(screen.getByText(/took the shop offline because documents were overdue/)).toBeTruthy();
    expect(screen.queryByText('legalTakedown')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('legalTakedown')).toBeTruthy();
  });

  it('renders a readable fallback for an action with no label', () => {
    render(<AuditEntryCard entry={entry({ action: 'shop.totally_new_thing' })} actorLabel="System" />);
    expect(screen.getByText(/performed shop\.totally_new_thing/)).toBeTruthy();
  });
});
