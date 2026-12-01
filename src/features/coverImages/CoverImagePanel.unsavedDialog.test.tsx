// @vitest-environment jsdom
// The panel's own close path and the router blocker share one in-page dialog (never two, never window.confirm).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

const h = vi.hoisted(() => ({
  remove: vi.fn(),
  rename: vi.fn(),
  setDefault: vi.fn(),
}));

vi.mock('../../auth/platformAccess', () => ({ useCanWrite: () => true }));
vi.mock('../../services/api', () => ({
  useExecuteRenameCoverLibraryImageMutation: () => [h.rename, { isLoading: false }],
  useExecuteDeleteCoverLibraryImageMutation: () => [h.remove, { isLoading: false }],
  useExecuteSetDefaultCoverLibraryImageMutation: () => [h.setDefault, { isLoading: false }],
}));

import { CoverImagePanel } from './CoverImagePanel';

const image = {
  id: 'id1',
  name: 'Cover 1',
  imageUrl: 'https://x/full.jpg',
  cardImageUrl: 'https://x/card.jpg',
  createdAt: '2026-01-01T00:00:00Z',
  order: 1,
};

function setup() {
  const onClose = vi.fn();
  const router = createMemoryRouter(
    [
      { path: '/a', element: <CoverImagePanel image={image} defaultImageId={null} onClose={onClose} restoreFocusTo={null} /> },
      { path: '/b', element: <div>B</div> },
    ],
    { initialEntries: ['/a'] },
  );
  render(<RouterProvider router={router} />);
  return { onClose, router };
}
const edit = () => fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Other' } });
const closeBtn = () => screen.getByRole('button', { name: 'Close cover image panel' });

let confirmSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  h.remove.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({}) });
  confirmSpy = vi.spyOn(window, 'confirm');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CoverImagePanel leave guards', () => {
  it('closing directly with edits shows the dialog; Stay keeps the panel, Discard closes exactly once', () => {
    const { onClose } = setup();
    edit();
    fireEvent.click(closeBtn());
    expect(screen.getAllByRole('button', { name: 'Discard changes' })).toHaveLength(1);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(screen.queryByRole('button', { name: 'Stay' })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(closeBtn());
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('router navigation while dirty shows the dialog; Stay resets and Discard proceeds', async () => {
    const { router, onClose } = setup();
    edit();
    await act(async () => void router.navigate('/b'));
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(router.state.location.pathname).toBe('/a');
    await act(async () => void router.navigate('/b'));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(router.state.location.pathname).toBe('/b');
    expect(onClose).not.toHaveBeenCalled();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('with both guards pending only one dialog shows, the router blocker first', async () => {
    const { router, onClose } = setup();
    edit();
    fireEvent.click(closeBtn());
    await act(async () => void router.navigate('/b'));
    expect(screen.getAllByRole('button', { name: 'Stay' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Stay' })); // resets the blocker
    expect(router.state.location.pathname).toBe('/a');
    expect(screen.getAllByRole('button', { name: 'Stay' })).toHaveLength(1); // close request still pending
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Delete opens the danger dialog; Cancel does not delete, Delete does', async () => {
    const { onClose } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('heading', { name: 'Delete "Cover 1"?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(h.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const danger = screen.getAllByRole('button', { name: 'Delete' }).find((b) => b.className.includes('bg-red-600'))!;
    await act(async () => void fireEvent.click(danger));
    expect(h.remove).toHaveBeenCalledWith({ imageId: 'id1' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
