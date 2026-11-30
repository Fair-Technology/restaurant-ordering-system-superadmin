// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  getUploadUrl: vi.fn(),
  register: vi.fn(),
  renderCrop: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));
vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('react-easy-crop', async () => {
  const React = await import('react');
  function FakeCropper(props: { onCropAreaChange: (a: unknown, b: unknown) => void; zoom: number }) {
    const { onCropAreaChange, zoom } = props;
    React.useEffect(() => {
      const px = { x: 0, y: 0, width: 1920 / zoom, height: 384 / zoom };
      onCropAreaChange(px, px);
    }, [onCropAreaChange, zoom]);
    return <div data-testid="cropper" />;
  }
  return { default: FakeCropper };
});
vi.mock('../features/coverImages/cropMath', () => ({
  renderCrop: (...a: unknown[]) => h.renderCrop(...a),
  safeAreaFraction: () => 0.6,
}));
vi.mock('../services/api', () => ({
  useExecuteListCoverImageLibraryForPlatformQuery: () => ({ data: { images: [], defaultImageId: null }, isLoading: false, isError: false, refetch: vi.fn() }),
  useExecuteGenerateCoverLibraryUploadUrlMutation: () => [h.getUploadUrl, { isLoading: false }],
  useExecuteRegisterCoverLibraryImageMutation: () => [h.register, { isLoading: false }],
  useExecuteRenameCoverLibraryImageMutation: () => [vi.fn(), { isLoading: false }],
  useExecuteDeleteCoverLibraryImageMutation: () => [vi.fn(), { isLoading: false }],
  useExecuteSetDefaultCoverLibraryImageMutation: () => [vi.fn(), { isLoading: false }],
}));

import { CoverImagesPage } from './CoverImagesPage';
import { COVER_UPLOAD_TIMEOUT_MS } from '../features/coverImages/imageRules';

const GENERIC = 'The upload did not finish. Check your connection and try again.';
const SLOT = { imageId: 'img1', uploadUrl: 'https://blob/put', blobUrl: 'https://blob/img1.jpg' };

class FakeImage {
  naturalWidth = 2000;
  naturalHeight = 1000;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_v: string) {
    queueMicrotask(() => this.onload?.());
  }
}

/** An RTK-style trigger result. `outcome` decides how it settles; `abort()` rejects it like RTK does. */
function trigger(outcome: () => Promise<unknown> | 'hang') {
  let reject!: (e: unknown) => void;
  const abort = vi.fn(() => reject({ name: 'AbortError' }));
  const res = outcome();
  const unwrap = () =>
    res === 'hang'
      ? new Promise((_, rej) => {
          reject = rej;
        })
      : res;
  return { unwrap, abort };
}
const ok = (v: unknown) => trigger(() => Promise.resolve(v));
const fail = (e: unknown) => trigger(() => Promise.reject(e));
const hang = () => trigger(() => 'hang');

async function flush() {
  await act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
}

async function openCropper() {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sunset' } });
  const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
  fireEvent.change(screen.getByTestId('cover-file-input'), { target: { files: [file] } });
  await screen.findByRole('dialog');
  await waitFor(() => expect(mainButton().disabled).toBe(false)); // the cropper has reported its area
}
const mainButton = () => screen.getByRole('button', { name: /Crop & upload|Try again|Uploading/ }) as HTMLButtonElement;
const clickMain = async () => {
  fireEvent.click(mainButton());
  await flush();
};

beforeEach(() => {
  h.getUploadUrl.mockReset().mockImplementation(() => ok(SLOT));
  h.register.mockReset().mockImplementation(() => ok({}));
  h.renderCrop.mockReset().mockImplementation(() => Promise.resolve(new Blob(['jpg'], { type: 'image/jpeg' })));
  h.fetch.mockReset().mockResolvedValue({ ok: true });
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('fetch', h.fetch);
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('CoverImagesPage upload', () => {
  it('exports a 60 second limit', () => {
    expect(COVER_UPLOAD_TIMEOUT_MS).toBe(60_000);
  });

  it('uploads and closes the dialog on success', async () => {
    render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    expect(h.register).toHaveBeenCalledWith({
      registerCoverLibraryImageRequestDto: { imageId: 'img1', url: SLOT.blobUrl, name: 'Sunset' },
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows a spinner with "Uploading…" while the upload is in flight', async () => {
    h.getUploadUrl.mockImplementation(hang);
    render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    const spinner = screen.getByRole('status', { name: 'Uploading' });
    expect(spinner.className).toContain('animate-spin');
    expect(mainButton().textContent).toContain('Uploading…');
    expect(mainButton().disabled).toBe(true);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('aborts after 60s, keeps dialog + picture open and shows the generic message', async () => {
    const req = hang();
    h.getUploadUrl.mockImplementation(() => req);
    render(<CoverImagesPage />);
    await openCropper();
    vi.useFakeTimers();
    await clickMain();
    expect(mainButton().textContent).toContain('Uploading…');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(COVER_UPLOAD_TIMEOUT_MS - 1);
    });
    expect(req.abort).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(req.abort).toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(GENERIC);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    expect(mainButton().textContent).toBe('Try again');
    expect(mainButton().disabled).toBe(false);
  });

  it('aborts a stuck blob PUT on timeout', async () => {
    let signal: AbortSignal | undefined;
    h.fetch.mockImplementation((_u: string, init: RequestInit) => {
      signal = init.signal as AbortSignal;
      return new Promise(() => undefined);
    });
    render(<CoverImagesPage />);
    await openCropper();
    vi.useFakeTimers();
    await clickMain();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(COVER_UPLOAD_TIMEOUT_MS);
    });
    expect(signal?.aborted).toBe(true);
    expect(screen.getByRole('alert').textContent).toBe(GENERIC);
  });

  describe.each([
    ['Cancel button', () => fireEvent.click(screen.getAllByRole('button', { name: 'Cancel' })[1])],
    ['X button', () => fireEvent.click(screen.getAllByRole('button', { name: 'Cancel' })[0])],
    ['Escape', () => fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })],
  ])('cancelling with the %s while uploading', (_n, act1) => {
    it('aborts the upload and discards the picture', async () => {
      const req = hang();
      h.getUploadUrl.mockImplementation(() => req);
      render(<CoverImagesPage />);
      await openCropper();
      await clickMain();
      expect((screen.getAllByRole('button', { name: 'Cancel' })[1] as HTMLButtonElement).disabled).toBe(false);
      act1();
      await flush();
      expect(req.abort).toHaveBeenCalled();
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
    });
  });

  it('cancelling aborts the blob PUT too', async () => {
    let signal: AbortSignal | undefined;
    h.fetch.mockImplementation((_u: string, init: RequestInit) => {
      signal = init.signal as AbortSignal;
      return new Promise(() => undefined);
    });
    render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancel' })[1]);
    await flush();
    expect(signal?.aborted).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('backdrop click cancels an in-flight upload', async () => {
    const req = hang();
    h.getUploadUrl.mockImplementation(() => req);
    const { container } = render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    fireEvent.click(container.querySelector('.bg-black\\/40') as HTMLElement);
    await flush();
    expect(req.abort).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('retry after a register-only failure skips getUploadUrl and the PUT', async () => {
    h.register.mockImplementationOnce(() => fail({ status: 500 }));
    render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    expect((await screen.findByRole('alert')).textContent).toBe(GENERIC);
    expect(h.getUploadUrl).toHaveBeenCalledTimes(1);
    expect(h.fetch).toHaveBeenCalledTimes(1);
    expect(h.register).toHaveBeenCalledTimes(1);

    await clickMain();
    expect(h.getUploadUrl).toHaveBeenCalledTimes(1);
    expect(h.fetch).toHaveBeenCalledTimes(1);
    expect(h.register).toHaveBeenCalledTimes(2);
    expect(h.register.mock.calls[1][0]).toEqual(h.register.mock.calls[0][0]);
    expect(h.renderCrop).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('retry after a full failure redoes all three steps with the same blob', async () => {
    h.getUploadUrl.mockImplementationOnce(() => fail({ status: 'FETCH_ERROR' }));
    render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    expect((await screen.findByRole('alert')).textContent).toBe(GENERIC);
    expect(h.fetch).not.toHaveBeenCalled();

    await clickMain();
    expect(h.getUploadUrl).toHaveBeenCalledTimes(2);
    expect(h.fetch).toHaveBeenCalledTimes(1);
    expect(h.register).toHaveBeenCalledTimes(1);
    expect(h.renderCrop).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('retries the PUT when the blob upload itself failed', async () => {
    h.fetch.mockResolvedValueOnce({ ok: false });
    render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    expect((await screen.findByRole('alert')).textContent).toBe(GENERIC);
    await clickMain();
    expect(h.getUploadUrl).toHaveBeenCalledTimes(1);
    expect(h.fetch).toHaveBeenCalledTimes(2);
    expect(h.register).toHaveBeenCalledTimes(1);
  });

  it('re-renders a fresh blob and redoes everything after the crop is adjusted', async () => {
    h.register.mockImplementationOnce(() => fail({ status: 500 }));
    render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    expect((await screen.findByRole('alert')).textContent).toBe(GENERIC);

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    await flush();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(mainButton().textContent).toBe('Crop & upload');

    await clickMain();
    expect(h.renderCrop).toHaveBeenCalledTimes(2);
    expect(h.getUploadUrl).toHaveBeenCalledTimes(2);
    expect(h.fetch).toHaveBeenCalledTimes(2);
    expect(h.register).toHaveBeenCalledTimes(2);
  });

  it('keeps the wrong-size message unchanged and the dialog open', async () => {
    h.register.mockImplementation(() => fail({ status: 400, data: { code: 'COVER_IMAGE_WRONG_SIZE' } }));
    render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The server rejected the image size. Cover images must be exactly 1920×384 — try cropping again.',
    );
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  });

  it('keeps the library-full message unchanged and the dialog open', async () => {
    h.getUploadUrl.mockImplementation(() => fail({ status: 409, data: { code: 'LIMIT_REACHED' } }));
    render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    expect((await screen.findByRole('alert')).textContent).toBe('The library is full (50 images). Delete one to add another.');
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('keeps the server-provided library-full text when there is one', async () => {
    h.getUploadUrl.mockImplementation(() => fail({ status: 409, data: { error: 'Library is full.' } }));
    render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    expect((await screen.findByRole('alert')).textContent).toBe('Library is full.');
  });

  it('ignores a second click while an attempt is in flight (double-press protection)', async () => {
    h.getUploadUrl.mockImplementation(hang);
    render(<CoverImagesPage />);
    await openCropper();
    const btn = mainButton();
    fireEvent.click(btn);
    fireEvent.click(btn);
    await flush();
    fireEvent.click(mainButton());
    await flush();
    expect(h.getUploadUrl).toHaveBeenCalledTimes(1);
    expect(h.renderCrop).toHaveBeenCalledTimes(1);
    expect(mainButton().disabled).toBe(true);
  });

  it('allows exactly one new attempt per deliberate click after a failure', async () => {
    h.getUploadUrl.mockImplementationOnce(() => fail({ status: 500 })).mockImplementation(hang);
    render(<CoverImagesPage />);
    await openCropper();
    await clickMain();
    await screen.findByRole('alert');
    const btn = mainButton();
    fireEvent.click(btn);
    fireEvent.click(btn);
    await flush();
    expect(h.getUploadUrl).toHaveBeenCalledTimes(2);
  });
});
