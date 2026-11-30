import { useCallback, useEffect, useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import { Minus, Plus, X } from 'lucide-react';
import { COVER_IMAGE_RULE as rule } from './imageRules';
import { renderCrop, safeAreaFraction } from './cropMath';
import type { PixelArea } from './cropMath';

interface Props {
  /** Object URL of the (already size-checked) source image. */
  imageUrl: string;
  /** The decoded source image, drawn onto the output canvas. */
  image: HTMLImageElement;
  /**
   * Called with the cropped 1920x384 JPEG. Not awaited: the owner runs the upload and reports progress through
   * `uploading` / `uploadError`. On a retry the SAME blob is passed again (the crop is not re-rendered).
   */
  onConfirm: (blob: Blob) => void;
  /** Cancel / X / Escape / backdrop. Stays enabled during the network upload so it can be aborted. */
  onCancel: () => void;
  /** True while the network upload is in flight. */
  uploading?: boolean;
  /** Message for a failed upload attempt; the main button then reads "Try again". */
  uploadError?: string | null;
  /** The user moved or zoomed the crop, so the previous blob is stale and the error no longer applies. */
  onEdit?: () => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.2;

function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 100) / 100));
}

export function CoverCropDialog({ imageUrl, image, onConfirm, onCancel, uploading = false, uploadError = null, onEdit }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [pixels, setPixels] = useState<PixelArea | null>(null);
  const [frame, setFrame] = useState<{ width: number; height: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const blobRef = useRef<Blob | null>(null);
  const savingRef = useRef(false);
  const safeFraction = safeAreaFraction(rule);
  const sideWidth = `${((1 - safeFraction) / 2) * 100}%`;

  useEffect(() => dialogRef.current?.focus(), []);

  const onEditRef = useRef(onEdit);
  useEffect(() => {
    onEditRef.current = onEdit;
  }, [onEdit]);
  const pixelsRef = useRef<PixelArea | null>(null);
  const onCropAreaChange = useCallback((_percent: PixelArea, px: PixelArea) => {
    const prev = pixelsRef.current;
    if (prev && prev.x === px.x && prev.y === px.y && prev.width === px.width && prev.height === px.height) return;
    pixelsRef.current = px;
    setPixels(px);
    // The crop really moved: a previously rendered blob is stale.
    if (blobRef.current) {
      blobRef.current = null;
      onEditRef.current?.();
    }
  }, []);

  async function handleSave() {
    if (!pixels || savingRef.current) return;
    savingRef.current = true;
    setSaveFailed(false);
    let blob = blobRef.current;
    if (!blob) {
      setSaving(true);
      try {
        blob = await renderCrop(image, pixels, rule);
        blobRef.current = blob;
      } catch {
        setSaveFailed(true);
        return;
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    } else {
      savingRef.current = false;
    }
    onConfirm(blob);
  }

  // Only the near-instant canvas render blocks Cancel; the network upload can be aborted.
  const cancelDisabled = saving;
  const mainDisabled = saving || uploading || !pixels;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={cancelDisabled ? undefined : onCancel} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Crop cover image"
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !cancelDisabled) onCancel();
        }}
        className="relative flex max-h-full w-full max-w-2xl flex-col overflow-y-auto rounded-2xl bg-white shadow-xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-line-soft px-5 py-3">
          <h2 className="text-base font-semibold text-ink">Crop cover image</h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={cancelDisabled}
            aria-label="Cancel"
            className="rounded-lg p-1.5 text-muted hover:bg-gray-100 hover:text-gray-700 disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <p className="text-sm text-gray-600">
            Drag to position and zoom to fit. The image is saved at {rule.outputWidth}×{rule.outputHeight}. Phones show
            only the centre part between the dashed lines.
          </p>
          <div className="relative h-64 overflow-hidden rounded-xl bg-gray-900 sm:h-80">
            <Cropper
              image={imageUrl}
              crop={crop}
              zoom={zoom}
              minZoom={MIN_ZOOM}
              maxZoom={MAX_ZOOM}
              aspect={rule.aspect}
              keyboardStep={10}
              showGrid={false}
              onCropChange={setCrop}
              onZoomChange={(z) => setZoom(clampZoom(z))}
              onCropAreaChange={onCropAreaChange}
              onCropComplete={onCropAreaChange}
              onCropSizeChange={setFrame}
              cropperProps={{ 'aria-label': 'Crop area. Use the arrow keys to move the image.' }}
            />
            {frame && (
              <div
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                style={{ width: frame.width, height: frame.height }}
                aria-hidden="true"
              >
                <div className="absolute inset-y-0 left-0 bg-black/55" style={{ width: sideWidth }} />
                <div className="absolute inset-y-0 right-0 bg-black/55" style={{ width: sideWidth }} />
                <div
                  className="absolute inset-y-0 border-x border-dashed border-line"
                  style={{ left: sideWidth, right: sideWidth }}
                />
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
                  Visible on phones
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2" role="group" aria-label="Zoom">
            <button
              type="button"
              className="rounded-lg border border-line p-2 disabled:opacity-40"
              onClick={() => setZoom((z) => clampZoom(z - ZOOM_STEP))}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Zoom out"
            >
              <Minus size={14} />
            </button>
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(clampZoom(Number(e.target.value)))}
              aria-label="Zoom"
              className="flex-1"
            />
            <button
              type="button"
              className="rounded-lg border border-line p-2 disabled:opacity-40"
              onClick={() => setZoom((z) => clampZoom(z + ZOOM_STEP))}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoom in"
            >
              <Plus size={14} />
            </button>
          </div>
          <p className="text-xs text-muted">Tip: click the image, then use the arrow keys to nudge it; + and − buttons zoom.</p>
          {uploadError && <p role="alert" className="text-sm text-red-600">{uploadError}</p>}
          {saveFailed && <p role="alert" className="text-sm text-red-600">Could not process the image. Try again.</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-line-soft px-5 py-3">
          <button type="button" onClick={onCancel} disabled={cancelDisabled} className="rounded-full px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-40">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={mainDisabled}
            className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-strong disabled:opacity-50"
          >
            {saving || uploading ? (
              <>
                <span
                  role="status"
                  aria-label="Uploading"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                />
                Uploading…
              </>
            ) : uploadError ? (
              'Try again'
            ) : (
              'Crop & upload'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
