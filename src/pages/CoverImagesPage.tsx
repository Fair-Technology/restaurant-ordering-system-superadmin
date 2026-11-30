import { inputClass } from '../components/layout/pageStyles';
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Pencil, Star, Trash2 } from 'lucide-react';
import { usePageTitle } from '../features/layout/usePageTitle';
import {
  useExecuteDeleteCoverLibraryImageMutation,
  useExecuteGenerateCoverLibraryUploadUrlMutation,
  useExecuteListCoverImageLibraryForPlatformQuery,
  useExecuteRegisterCoverLibraryImageMutation,
  useExecuteRenameCoverLibraryImageMutation,
  useExecuteSetDefaultCoverLibraryImageMutation,
} from '../services/api';
import type { CoverLibraryImage } from '../services/api';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { WriteOnly, WriteFieldset } from '../auth/WriteOnly';
import { CoverCropDialog } from '../features/coverImages/CoverCropDialog';
import {
  COVER_IMAGE_RULE,
  COVER_NAME_MAX_LENGTH,
  COVER_UPLOAD_TIMEOUT_MS,
  IMAGE_MAX_BYTES,
  IMAGE_TYPES,
  MAX_COVER_LIBRARY_IMAGES,
  isLimitReachedError,
  isWrongSizeError,
  meetsMinimumSize,
  validCoverName,
} from '../features/coverImages/imageRules';

const btnClass =
  'inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-strong disabled:opacity-50 disabled:cursor-not-allowed';

const DEFAULT_DELETE_BLOCKED =
  'This is the platform default — set another image as the default before deleting this one.';

const DELETE_CONFIRM =
  'Delete this cover image from the library?\n\nShops that have already picked this image keep their own copy — deleting it here does not affect them. It will no longer be offered to other shops.';

function apiMessage(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: string } } | undefined)?.data;
  return data?.error ?? fallback;
}

const UPLOAD_INCOMPLETE = 'The upload did not finish. Check your connection and try again.';

/** Where a (possibly retried) upload of one rendered blob has got to. Keyed off the blob object. */
interface UploadProgress {
  blob: Blob;
  slot?: { imageId: string; uploadUrl: string; blobUrl: string };
  putDone: boolean;
}

/** One in-flight attempt: what to abort, and why it ended. */
interface Attempt {
  controller: AbortController;
  current: { abort: () => void } | null;
  cancelled: boolean;
}

interface Picked {
  url: string;
  image: HTMLImageElement;
}

export function CoverImagesPage() {
  usePageTitle('Cover images');
  const { data, isLoading, isError, refetch } = useExecuteListCoverImageLibraryForPlatformQuery();
  const [getUploadUrl, { isLoading: isGettingUrl }] = useExecuteGenerateCoverLibraryUploadUrlMutation();
  const [register, { isLoading: isRegistering }] = useExecuteRegisterCoverLibraryImageMutation();
  const [rename, { isLoading: isRenaming }] = useExecuteRenameCoverLibraryImageMutation();
  const [remove, { isLoading: isDeleting }] = useExecuteDeleteCoverLibraryImageMutation();
  const [setDefault, { isLoading: isSettingDefault }] = useExecuteSetDefaultCoverLibraryImageMutation();

  const [name, setName] = useState('');
  const [picked, setPicked] = useState<Picked | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const pickedUrl = useRef<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const progressRef = useRef<UploadProgress | null>(null);
  const attemptRef = useRef<Attempt | null>(null);

  useEffect(() => () => {
    if (pickedUrl.current) URL.revokeObjectURL(pickedUrl.current);
  }, []);

  function closeCropper() {
    if (pickedUrl.current) URL.revokeObjectURL(pickedUrl.current);
    pickedUrl.current = null;
    progressRef.current = null;
    setUploadError(null);
    setPicked(null);
  }

  /** Cancel / X / Escape / backdrop: abort anything in flight, then discard the picture. */
  function handleCancel() {
    const attempt = attemptRef.current;
    if (attempt) {
      attempt.cancelled = true;
      attempt.controller.abort();
      attempt.current?.abort();
      attemptRef.current = null;
      setUploading(false);
    }
    closeCropper();
  }

  /** Drops the stale failure when the user re-adjusts the crop (the dialog then renders a fresh blob). */
  function handleCropEdited() {
    progressRef.current = null;
    setUploadError(null);
  }

  if (isLoading) {
    return <LoadingScreen title="Loading cover images" subtitle="Fetching the cover image library." />;
  }
  if (isError || !data) {
    return (
      <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-red-500">
        <p>Failed to load the cover image library.</p>
        <button type="button" className={`${btnClass} mt-4`} onClick={() => void refetch()}>
          Retry
        </button>
      </div>
    );
  }

  const images = data.images;
  const defaultImageId = data.defaultImageId ?? null;
  const full = images.length >= MAX_COVER_LIBRARY_IMAGES;
  const busy = uploading || isGettingUrl || isRegistering || isRenaming || isDeleting || isSettingDefault;
  const cleanName = validCoverName(name);

  function handleFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      setError('Choose a JPEG, PNG or WebP image.');
      return;
    }
    if (file.size > IMAGE_MAX_BYTES) {
      setError('That file is too large. The limit is 10 MB.');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (!meetsMinimumSize(img.naturalWidth, img.naturalHeight, COVER_IMAGE_RULE)) {
        URL.revokeObjectURL(url);
        setError(
          `That image is ${img.naturalWidth}×${img.naturalHeight}. Cover images must be at least ${COVER_IMAGE_RULE.minWidth}×${COVER_IMAGE_RULE.minHeight} pixels.`,
        );
        return;
      }
      pickedUrl.current = url;
      setPicked({ url, image: img });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError('That file could not be read as an image.');
    };
    img.src = url;
  }

  async function handleCropped(blob: Blob) {
    if (!cleanName || attemptRef.current) return;
    setError(null);
    setUploadError(null);
    setUploading(true);
    const attempt: Attempt = { controller: new AbortController(), current: null, cancelled: false };
    attemptRef.current = attempt;
    const timer = setTimeout(() => {
      attempt.controller.abort();
      attempt.current?.abort();
    }, COVER_UPLOAD_TIMEOUT_MS);
    const aborted = new Promise<never>((_, reject) => {
      attempt.controller.signal.addEventListener('abort', () => reject(new Error('upload aborted')));
    });
    aborted.catch(() => undefined);
    // Resolves with `p`, but rejects as soon as the attempt is aborted (timeout or Cancel).
    const guard = <T,>(p: Promise<T>) => Promise.race([p, aborted]);

    if (progressRef.current?.blob !== blob) progressRef.current = { blob, putDone: false };
    const progress = progressRef.current;
    try {
      if (!progress.slot) {
        const req = getUploadUrl({ generateCoverLibraryUploadUrlRequestDto: { contentType: 'image/jpeg' } });
        attempt.current = req;
        progress.slot = await guard(req.unwrap());
      }
      const slot = progress.slot;
      if (!progress.putDone) {
        attempt.current = null;
        const put = await guard(
          fetch(slot.uploadUrl, {
            method: 'PUT',
            headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': 'image/jpeg' },
            body: blob,
            signal: attempt.controller.signal,
          }),
        );
        if (!put.ok) throw new Error('blob upload failed');
        progress.putDone = true;
      }
      const reg = register({
        registerCoverLibraryImageRequestDto: { imageId: slot.imageId, url: slot.blobUrl, name: cleanName },
      });
      attempt.current = reg;
      await guard(reg.unwrap());
      closeCropper();
      setName('');
    } catch (err) {
      if (attempt.cancelled) return; // the user cancelled; the dialog is already closed
      if (isWrongSizeError(err)) {
        setUploadError(`The server rejected the image size. Cover images must be exactly ${COVER_IMAGE_RULE.outputWidth}×${COVER_IMAGE_RULE.outputHeight} — try cropping again.`);
      } else if (isLimitReachedError(err)) {
        setUploadError(apiMessage(err, `The library is full (${MAX_COVER_LIBRARY_IMAGES} images). Delete one to add another.`));
      } else {
        setUploadError(UPLOAD_INCOMPLETE);
      }
    } finally {
      clearTimeout(timer);
      if (attemptRef.current === attempt) {
        attemptRef.current = null;
        setUploading(false);
      }
    }
  }

  async function handleRename(image: CoverLibraryImage) {
    const next = validCoverName(editName);
    if (!next) return;
    setError(null);
    try {
      await rename({ imageId: image.id, body: { name: next } }).unwrap();
      setEditingId(null);
    } catch (err) {
      setError(apiMessage(err, 'Failed to rename the cover image.'));
    }
  }

  async function handleSetDefault(image: CoverLibraryImage) {
    setError(null);
    try {
      await setDefault({ imageId: image.id }).unwrap();
    } catch (err) {
      setError(apiMessage(err, 'Failed to set the default cover image.'));
    }
  }

  async function handleDelete(image: CoverLibraryImage) {
    if (!window.confirm(DELETE_CONFIRM)) return;
    setError(null);
    try {
      await remove({ imageId: image.id }).unwrap();
    } catch (err) {
      setError(apiMessage(err, 'Failed to delete the cover image.'));
    }
  }

  return (
    <div>
      <div className="mb-[18px]">
        <div className="text-[13px] text-muted">Platform</div>
        <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Cover images</h1>
        <p className="mt-1 text-sm text-muted">
          A library of ready-made cover images that restaurant admins can pick from. Images are cropped to {COVER_IMAGE_RULE.aspect}:1 and saved at{' '}
          {COVER_IMAGE_RULE.outputWidth}×{COVER_IMAGE_RULE.outputHeight}.
        </p>
      </div>

      <div className="glass-card rounded-2xl border border-line bg-white p-6 mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-gray-700">Add an image</h2>
          <span className="text-sm text-muted" data-testid="library-count">
            {images.length} / {MAX_COVER_LIBRARY_IMAGES} images
          </span>
        </div>
        <WriteOnly>
          {full ? (
            <p className="text-sm text-amber-700" role="status">
              The library is full ({MAX_COVER_LIBRARY_IMAGES} images). Delete one to add another.
            </p>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label htmlFor="coverName" className="block text-[13px] font-semibold text-ink mb-1">
                  Name
                </label>
                <input
                  id="coverName"
                  className={inputClass}
                  value={name}
                  maxLength={COVER_NAME_MAX_LENGTH}
                  disabled={busy}
                  placeholder="e.g. Sunset terrace"
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <input
                ref={fileRef}
                type="file"
                accept={IMAGE_TYPES.join(',')}
                aria-label="Cover image file"
                data-testid="cover-file-input"
                className="hidden"
                onChange={(e) => {
                  handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button type="button" className={btnClass} disabled={busy || !cleanName} onClick={() => fileRef.current?.click()}>
                <ImagePlus className="w-4 h-4" />
                Choose image…
              </button>
            </div>
          )}
          {!full && !cleanName && <p className="text-xs text-muted mt-2">Enter a name first, then choose an image (at least {COVER_IMAGE_RULE.minWidth}×{COVER_IMAGE_RULE.minHeight} pixels).</p>}
        </WriteOnly>
        {error && (
          <p role="alert" className="mt-3 rounded-full bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>

      {images.length === 0 ? (
        <div className="glass-card rounded-2xl border border-line bg-white p-12 text-center text-sm text-muted">
          No cover images yet. Upload the first one above and restaurant admins will be able to pick it for their shop.
        </div>
      ) : (
        <WriteFieldset>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((image) => {
              const isDefault = image.id === defaultImageId;
              return (
              <li key={image.id} className="glass-card rounded-2xl border border-line bg-white overflow-hidden">
                <div className="relative">
                  <img
                    src={image.cardImageUrl}
                    alt={image.name}
                    loading="lazy"
                    style={{ aspectRatio: COVER_IMAGE_RULE.aspect }}
                    className="w-full object-cover bg-gray-100"
                  />
                  {isDefault && (
                    <span
                      data-testid="default-badge"
                      className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-white shadow"
                    >
                      <Star className="w-3 h-3" aria-hidden="true" />
                      Default
                    </span>
                  )}
                </div>
                <div className="p-3">
                  {editingId === image.id ? (
                    <form
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleRename(image);
                      }}
                    >
                      <input
                        className={inputClass}
                        aria-label="Image name"
                        value={editName}
                        maxLength={COVER_NAME_MAX_LENGTH}
                        disabled={busy}
                        onChange={(e) => setEditName(e.target.value)}
                      />
                      <button type="submit" className={btnClass} disabled={busy || !validCoverName(editName)}>
                        Save
                      </button>
                      <button type="button" className="text-sm text-muted px-2" onClick={() => setEditingId(null)} disabled={busy}>
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-ink">{image.name}</p>
                      <WriteOnly>
                        <div className="flex gap-1 flex-shrink-0">
                          {!isDefault && (
                            <button
                              type="button"
                              aria-label={`Set ${image.name} as default`}
                              title="Set as default"
                              className="inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-xs font-medium text-accent hover:bg-indigo-50 disabled:opacity-40"
                              disabled={busy}
                              onClick={() => void handleSetDefault(image)}
                            >
                              <Star className="w-4 h-4" aria-hidden="true" />
                              Set as default
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Rename ${image.name}`}
                            className="rounded-lg p-1.5 text-muted hover:bg-cream disabled:opacity-40"
                            disabled={busy}
                            onClick={() => {
                              setEditingId(image.id);
                              setEditName(image.name);
                            }}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${image.name}`}
                            className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 disabled:opacity-40"
                            disabled={busy || isDefault}
                            title={isDefault ? DEFAULT_DELETE_BLOCKED : undefined}
                            onClick={() => void handleDelete(image)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </WriteOnly>
                    </div>
                  )}
                  {isDefault && editingId !== image.id && (
                    <p className="mt-1 text-xs text-muted">{DEFAULT_DELETE_BLOCKED}</p>
                  )}
                </div>
              </li>
              );
            })}
          </ul>
        </WriteFieldset>
      )}

      {picked && (
        <CoverCropDialog
          imageUrl={picked.url}
          image={picked.image}
          uploading={uploading}
          uploadError={uploadError}
          onEdit={handleCropEdited}
          onConfirm={(blob) => void handleCropped(blob)}
          onCancel={handleCancel}
        />
      )}
    </div>
  );
}
