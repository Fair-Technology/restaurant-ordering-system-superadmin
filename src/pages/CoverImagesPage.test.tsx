// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

const h = vi.hoisted(() => ({
  canWrite: true,
  list: { data: { images: [] as unknown[], defaultImageId: null } as { images: unknown[]; defaultImageId?: string | null }, isLoading: false, isError: false, refetch: vi.fn() },
  remove: vi.fn(),
  rename: vi.fn(),
  setDefault: vi.fn(),
  imageSize: { w: 2000, h: 1000 },
}));

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => h.canWrite }));
vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../features/coverImages/CoverCropDialog', () => ({
  CoverCropDialog: () => <div role="dialog">cropper</div>,
}));
vi.mock('../services/api', () => ({
  useExecuteListCoverImageLibraryForPlatformQuery: () => h.list,
  useExecuteGenerateCoverLibraryUploadUrlMutation: () => [vi.fn(), { isLoading: false }],
  useExecuteRegisterCoverLibraryImageMutation: () => [vi.fn(), { isLoading: false }],
  useExecuteRenameCoverLibraryImageMutation: () => [h.rename, { isLoading: false }],
  useExecuteDeleteCoverLibraryImageMutation: () => [h.remove, { isLoading: false }],
  useExecuteSetDefaultCoverLibraryImageMutation: () => [h.setDefault, { isLoading: false }],
}));

import { CoverImagesPage } from './CoverImagesPage';

/** A data router, because the panel's unsaved-changes guard (useBlocker) needs one. */
function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/cover-images', element: <CoverImagesPage /> },
      { path: '/', element: <div>HOME</div> },
    ],
    { initialEntries: ['/cover-images'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

function img(i: number) {
  return {
    id: `id${i}`,
    name: `Cover ${i}`,
    imageUrl: `https://x/full${i}.jpg`,
    cardImageUrl: `https://x/card${i}.jpg`,
    createdAt: '2026-01-01T00:00:00Z',
    order: i,
  };
}

class FakeImage {
  naturalWidth = h.imageSize.w;
  naturalHeight = h.imageSize.h;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_v: string) {
    queueMicrotask(() => this.onload?.());
  }
}

beforeEach(() => {
  h.canWrite = true;
  h.list.data = { images: [], defaultImageId: null };
  h.list.isLoading = false;
  h.list.isError = false;
  h.imageSize = { w: 2000, h: 1000 };
  h.setDefault.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ defaultImageId: 'id2' }) });
  h.rename.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({}) });
  h.remove.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({}) });
  vi.stubGlobal('Image', FakeImage);
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function pickFile() {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sunset' } });
  const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
  fireEvent.change(screen.getByTestId('cover-file-input'), { target: { files: [file] } });
}

describe('CoverImagesPage', () => {
  it('shows the empty state', () => {
    render(<CoverImagesPage />);
    expect(screen.getByText(/No cover images yet/)).toBeTruthy();
    expect(screen.getByTestId('library-count').textContent).toContain('0 / 50');
  });

  it('shows an error with retry', () => {
    h.list.isError = true;
    render(<CoverImagesPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(h.list.refetch).toHaveBeenCalled();
  });

  it('renders the card thumbnail and name', () => {
    h.list.data = { images: [img(1), img(2)] };
    render(<CoverImagesPage />);
    const thumb = screen.getByAltText('Cover 1') as HTMLImageElement;
    expect(thumb.src).toBe('https://x/card1.jpg');
    expect(screen.getByText('Cover 2')).toBeTruthy();
    expect(screen.getByTestId('library-count').textContent).toContain('2 / 50');
  });

  const card = (name: string) => screen.getByLabelText(`Open ${name}`);
  const open = (name: string) => fireEvent.click(card(name));
  const panel = () => screen.getByRole('dialog');
  const nameInput = () => within(panel()).getByLabelText('Name') as HTMLInputElement;
  const saveBtn = () => within(panel()).getByRole('button', { name: 'Save changes' }) as HTMLButtonElement;
  const deleteBtn = () => within(panel()).getByRole('button', { name: 'Delete' }) as HTMLButtonElement;

  it('marks the default image on its card', () => {
    h.list.data = { images: [img(1), img(2)], defaultImageId: 'id1' };
    renderPage();
    expect(screen.getAllByTestId('default-badge')).toHaveLength(1);
  });

  it('shows no badge when no default is set', () => {
    h.list.data = { images: [img(1)], defaultImageId: null };
    renderPage();
    expect(screen.queryByTestId('default-badge')).toBeNull();
  });

  it('has no inline per-card buttons any more', () => {
    h.list.data = { images: [img(1)], defaultImageId: null };
    renderPage();
    expect(screen.queryByRole('button', { name: /Delete Cover 1|Rename Cover 1|Set Cover 1 as default/ })).toBeNull();
  });

  it('opens the panel on card click and Enter, and closes it with X', () => {
    h.list.data = { images: [img(1)] };
    renderPage();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(card('Cover 1'), { key: 'Enter' });
    expect(within(panel()).getByRole('heading', { name: 'Cover 1' })).toBeTruthy();
    expect(nameInput().value).toBe('Cover 1');
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close cover image panel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the Default pill and the explanation for the default image, and blocks delete', () => {
    h.list.data = { images: [img(1), img(2)], defaultImageId: 'id1' };
    renderPage();
    open('Cover 1');
    expect(within(panel()).getByTestId('panel-default-badge')).toBeTruthy();
    expect(within(panel()).getByText('This is the platform default.')).toBeTruthy();
    expect(within(panel()).queryByRole('button', { name: /as default/ })).toBeNull();
    expect(deleteBtn().disabled).toBe(true);
    expect(deleteBtn().title).toContain('set another image as the default');
  });

  it('offers Set as default on a non-default image and calls the mutation', async () => {
    h.list.data = { images: [img(1), img(2)], defaultImageId: 'id1' };
    renderPage();
    open('Cover 2');
    expect(within(panel()).queryByTestId('panel-default-badge')).toBeNull();
    expect(deleteBtn().disabled).toBe(false);
    fireEvent.click(within(panel()).getByRole('button', { name: 'Set Cover 2 as default' }));
    await waitFor(() => expect(h.setDefault).toHaveBeenCalledWith({ imageId: 'id2' }));
  });

  it('renames: dirty enables Save, Save sends the trimmed name', async () => {
    h.list.data = { images: [img(1)] };
    renderPage();
    open('Cover 1');
    expect(saveBtn().disabled).toBe(true);
    fireEvent.change(nameInput(), { target: { value: '  Renamed  ' } });
    expect(saveBtn().disabled).toBe(false);
    fireEvent.click(saveBtn());
    await waitFor(() => expect(h.rename).toHaveBeenCalledWith({ imageId: 'id1', body: { name: 'Renamed' } }));
    await waitFor(() => expect(saveBtn().disabled).toBe(true));
    expect(nameInput().value).toBe('Renamed');
  });

  it('refuses a blank name', () => {
    h.list.data = { images: [img(1)] };
    renderPage();
    open('Cover 1');
    fireEvent.change(nameInput(), { target: { value: '   ' } });
    expect(saveBtn().disabled).toBe(true);
    expect(within(panel()).getByText(/Enter a name of 1 to/)).toBeTruthy();
  });

  it('Discard restores the saved name', () => {
    h.list.data = { images: [img(1)] };
    renderPage();
    open('Cover 1');
    fireEvent.change(nameInput(), { target: { value: 'Other' } });
    fireEvent.click(within(panel()).getByRole('button', { name: 'Discard' }));
    expect(nameInput().value).toBe('Cover 1');
  });

  it('warns before closing with an unsaved rename; staying keeps the panel, discarding closes it', () => {
    h.list.data = { images: [img(1)] };
    const confirm = vi.spyOn(window, 'confirm');
    renderPage();
    open('Cover 1');
    fireEvent.change(nameInput(), { target: { value: 'Other' } });
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close cover image panel' }));
    expect(screen.getAllByRole('button', { name: 'Stay' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
    expect(screen.queryByRole('button', { name: 'Stay' })).toBeNull();
    expect(nameInput().value).toBe('Other');
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close cover image panel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
  });

  it('closes without a prompt when nothing changed', () => {
    h.list.data = { images: [img(1)] };
    const confirm = vi.spyOn(window, 'confirm');
    renderPage();
    open('Cover 1');
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close cover image panel' }));
    expect(confirm).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Delete opens a danger dialog naming the image; Cancel does not delete, confirm does and closes', async () => {
    h.list.data = { images: [img(1)] };
    const confirm = vi.spyOn(window, 'confirm');
    renderPage();
    open('Cover 1');
    fireEvent.click(deleteBtn());
    expect(screen.getByRole('heading', { name: 'Delete "Cover 1"?' })).toBeTruthy();
    expect(screen.getByText(/keep their own copy/)).toBeTruthy();
    expect(screen.getByText('This cannot be undone.')).toBeTruthy();
    const confirmBtn = () => screen.getAllByRole('button', { name: 'Delete' }).find((b) => b.className.includes('bg-red-600'))!;
    expect(confirmBtn()).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('This cannot be undone.')).toBeNull();
    expect(h.remove).not.toHaveBeenCalled();
    fireEvent.click(deleteBtn());
    fireEvent.click(confirmBtn());
    await waitFor(() => expect(h.remove).toHaveBeenCalledWith({ imageId: 'id1' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(confirm).not.toHaveBeenCalled();
  });

  it("surfaces the backend's message on a 409 delete and keeps the panel open", async () => {
    h.list.data = { images: [img(1)], defaultImageId: null };
    const msg = 'The default cover image cannot be deleted. Choose another image as the default first.';
    h.remove.mockReturnValue({
      unwrap: () => Promise.reject({ status: 409, data: { code: 'CONFLICT', error: msg, errorCode: 'DEFAULT_COVER_IMAGE_IN_USE' } }),
    });
    renderPage();
    open('Cover 1');
    fireEvent.click(deleteBtn());
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' }).find((b) => b.className.includes('bg-red-600'))!);
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.every((a) => a.textContent === msg)).toBe(true);
    expect(screen.getByRole('dialog', { name: /Cover image/ })).toBeTruthy();
  });

  it('blocks upload at the 50-image cap', () => {
    h.list.data = { images: Array.from({ length: 50 }, (_, i) => img(i)) };
    render(<CoverImagesPage />);
    expect(screen.getByTestId('library-count').textContent).toContain('50 / 50');
    expect(screen.getByText(/The library is full/)).toBeTruthy();
    expect(screen.queryByTestId('cover-file-input')).toBeNull();
  });

  it('rejects a too-small source before opening the cropper', async () => {
    h.imageSize = { w: 1000, h: 300 };
    render(<CoverImagesPage />);
    pickFile();
    expect((await screen.findByRole('alert')).textContent).toContain('at least 1200×240');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the cropper for a big enough image', async () => {
    render(<CoverImagesPage />);
    pickFile();
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('hides upload and mutation controls for read-only operators', () => {
    h.canWrite = false;
    h.list.data = { images: [img(1)] };
    render(<CoverImagesPage />);
    expect(screen.queryByTestId('cover-file-input')).toBeNull();
    expect(screen.getByText('Cover 1')).toBeTruthy();
  });

  it('read-only operators get a disabled name and no footer or actions in the panel', () => {
    h.canWrite = false;
    h.list.data = { images: [img(1), img(2)], defaultImageId: 'id1' };
    renderPage();
    open('Cover 2');
    expect(nameInput().matches(':disabled')).toBe(true); // via the disabled fieldset
    expect(within(panel()).queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(within(panel()).queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(within(panel()).queryByRole('button', { name: /as default/ })).toBeNull();
  });
});
