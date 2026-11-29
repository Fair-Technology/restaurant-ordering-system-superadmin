// @vitest-environment jsdom
// useBlocker needs a data router and jsdom cannot fire a real beforeunload/blocked navigation here, so the
// guard hook is stubbed; the dirty tracking, Save gating, confirm dialog and failed-save behaviour are real.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../hooks/useUnsavedGuard', () => ({
  useUnsavedGuard: () => ({ state: 'unblocked', reset: vi.fn(), proceed: vi.fn() }),
}));
vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));

const update = vi.fn();
const plan = { name: 'Pro', internalKey: 'pro', isVisible: true, sortOrder: 1, limits: [] };
const planResult = { plan };
vi.mock('../services/api', () => ({
  useGetShopByIdQuery: () => ({ data: undefined }),
  useGetPlanQuery: () => ({ data: planResult, isLoading: false, isError: false }),
  useUpdatePlanMutation: () => [update, { isLoading: false }],
}));

import { EditPlanPage } from './EditPlanPage';

function setup() {
  render(
    <MemoryRouter initialEntries={['/plans/p1']}>
      <Routes>
        <Route path="/plans/:planId" element={<EditPlanPage />} />
      </Routes>
    </MemoryRouter>,
  );
}
const saveButton = () => screen.getByRole('button', { name: 'Save Changes' }) as HTMLButtonElement;
const nameInput = () => screen.getByPlaceholderText('Plan name') as HTMLInputElement;

describe('EditPlanPage save guard', () => {
  afterEach(() => {
    cleanup();
    update.mockReset();
  });

  it('disables Save until something changes, and again when reverted', () => {
    setup();
    expect(saveButton().disabled).toBe(true);
    fireEvent.change(nameInput(), { target: { value: 'Plus' } });
    expect(saveButton().disabled).toBe(false);
    expect(screen.getByText('Not saved yet')).toBeTruthy();
    fireEvent.change(nameInput(), { target: { value: 'Pro' } });
    expect(saveButton().disabled).toBe(true);
  });

  it('confirms with the change list before sending', () => {
    setup();
    fireEvent.change(nameInput(), { target: { value: 'Plus' } });
    fireEvent.click(saveButton());
    expect(screen.getByText('Save plan changes?')).toBeTruthy();
    expect(screen.getByText('Name: "Pro" → "Plus"')).toBeTruthy();
    expect(screen.getByText('This changes the Pro plan for every restaurant subscribed to it.')).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
  });

  it('keeps the edits when the save fails', async () => {
    update.mockReturnValue({ unwrap: () => Promise.reject({ data: { error: 'Nope' } }) });
    setup();
    fireEvent.change(nameInput(), { target: { value: 'Plus' } });
    fireEvent.click(saveButton());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(screen.getByText('Nope')).toBeTruthy());
    expect(nameInput().value).toBe('Plus');
  });
});
