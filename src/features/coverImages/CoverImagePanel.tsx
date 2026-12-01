import { useState } from 'react';
import { Star, Trash2 } from 'lucide-react';
import { SidePanel } from '../../components/ui/SidePanel';
import { PanelDiscardSave, PanelSaveStatus, PanelShell, panelFocusRing } from '../../components/ui/PanelShell';
import { inputClass } from '../../components/layout/pageStyles';
import { WriteFieldset, WriteOnly } from '../../auth/WriteOnly';
import { useCanWrite } from '../../auth/platformAccess';
import { ConfirmChangesDialog } from '../../components/ui/ConfirmChangesDialog';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard';
import {
  useExecuteDeleteCoverLibraryImageMutation,
  useExecuteRenameCoverLibraryImageMutation,
  useExecuteSetDefaultCoverLibraryImageMutation,
  type CoverLibraryImage,
} from '../../services/api';
import { COVER_IMAGE_RULE, COVER_NAME_MAX_LENGTH, validCoverName } from './imageRules';
import { UnsavedChangesDialog } from '../../components/ui/UnsavedChangesDialog';

export const DEFAULT_DELETE_BLOCKED =
  'This is the platform default — set another image as the default before deleting this one.';

const CLOSE_LABEL = 'Close cover image panel';

/** Same pill as the one on the grid card (inline, not overlaid). */
export const DEFAULT_BADGE_CLASS =
  'inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-white shadow';

function apiMessage(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: string } } | undefined)?.data;
  return data?.error ?? fallback;
}

interface CoverImagePanelProps {
  image: CoverLibraryImage;
  defaultImageId: string | null;
  onClose: () => void;
  /** The grid card that opened the panel; focus returns to it on close. */
  restoreFocusTo: HTMLElement | null;
}

/** Right-hand panel for one library image: preview, rename, set as default, delete. Single view, no section nav. */
export function CoverImagePanel({ image, defaultImageId, onClose, restoreFocusTo }: CoverImagePanelProps) {
  const canWrite = useCanWrite();
  const [rename, { isLoading: isRenaming }] = useExecuteRenameCoverLibraryImageMutation();
  const [remove, { isLoading: isDeleting }] = useExecuteDeleteCoverLibraryImageMutation();
  const [setDefault, { isLoading: isSettingDefault }] = useExecuteSetDefaultCoverLibraryImageMutation();
  const busy = isRenaming || isDeleting || isSettingDefault;
  const isDefault = image.id === defaultImageId;

  // Draft vs. last saved. A refetch replaces the saved name, and the draft too unless it has edits.
  const [syncedName, setSyncedName] = useState(image.name);
  const [baseline, setBaseline] = useState(image.name);
  const [draft, setDraft] = useState(image.name);
  if (image.name !== syncedName) {
    setSyncedName(image.name);
    setBaseline(image.name);
    if (draft === baseline) setDraft(image.name);
  }
  const [error, setError] = useState<string | null>(null);

  const cleanName = validCoverName(draft);
  const dirty = canWrite && draft !== baseline;
  const nameInvalid = draft !== baseline && !cleanName;

  // Navigation away from the page and the explicit close paths share one wording.
  const [pendingClose, setPendingClose] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const blocker = useUnsavedGuard(dirty);
  const requestClose = () => {
    if (dirty) {
      setPendingClose(true);
      return;
    }
    onClose();
  };

  const discard = () => {
    setDraft(baseline);
    setError(null);
  };

  const save = async () => {
    if (!cleanName) return;
    setError(null);
    try {
      await rename({ imageId: image.id, body: { name: cleanName } }).unwrap();
      setBaseline(cleanName);
      setDraft(cleanName);
    } catch (err) {
      setError(apiMessage(err, 'Failed to rename the cover image.'));
    }
  };

  const makeDefault = async () => {
    setError(null);
    try {
      await setDefault({ imageId: image.id }).unwrap();
    } catch (err) {
      setError(apiMessage(err, 'Failed to set the default cover image.'));
    }
  };

  const del = async () => {
    setError(null);
    try {
      await remove({ imageId: image.id }).unwrap();
      setConfirmingDelete(false);
      onClose(); // nothing unsaved matters once the image is gone
    } catch (err) {
      setError(apiMessage(err, 'Failed to delete the cover image.'));
    }
  };

  const footerLeft = canWrite ? (
    <button
      type="button"
      onClick={() => setConfirmingDelete(true)}
      disabled={busy || isDefault}
      title={isDefault ? DEFAULT_DELETE_BLOCKED : undefined}
      className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-white px-4 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:hover:bg-white sm:h-11 ${panelFocusRing}`}
    >
      <Trash2 className="h-4 w-4" aria-hidden="true" />
      Delete
    </button>
  ) : undefined;

  const footerRight = canWrite ? (
    <>
      <PanelSaveStatus dirty={dirty} unsavedText="Unsaved changes" savedText="All changes saved" />
      <PanelDiscardSave
        dirty={dirty}
        isSaving={busy || nameInvalid}
        onDiscard={discard}
        onSave={() => void save()}
        discardLabel="Discard"
        saveLabel={isRenaming ? 'Saving…' : 'Save changes'}
      />
    </>
  ) : undefined;

  return (
    <>
      <SidePanel
        label={`Cover image: ${image.name}`}
        onClose={requestClose}
        restoreFocusTo={restoreFocusTo}
        closeDisabled={busy}
        widthClassName="sm:w-[min(640px,92vw)]"
      >
        <PanelShell
          onClose={requestClose}
          closeLabel={CLOSE_LABEL}
          title={image.name}
          headerExtra={
            isDefault ? (
              <span data-testid="panel-default-badge" className={DEFAULT_BADGE_CLASS}>
                <Star className="h-3 w-3" aria-hidden="true" />
                Default
              </span>
            ) : undefined
          }
          navLabel="Cover image sections"
          sections={[]}
          activeSection="details"
          onSectionChange={() => undefined}
          footerLeft={footerLeft}
          footerRight={footerRight}
        >
          <img
            src={image.cardImageUrl}
            alt={image.name}
            style={{ aspectRatio: COVER_IMAGE_RULE.aspect }}
            className="w-full rounded-2xl border border-line bg-gray-100 object-cover"
          />

          <div className="glass-card space-y-4 rounded-2xl border border-line bg-white p-5">
            <WriteFieldset className="space-y-1">
              <label htmlFor="coverImageName" className="block text-[13px] font-semibold text-ink">
                Name
              </label>
              <input
                id="coverImageName"
                className={inputClass}
                value={draft}
                maxLength={COVER_NAME_MAX_LENGTH}
                disabled={busy}
                aria-invalid={nameInvalid}
                onChange={(e) => setDraft(e.target.value)}
              />
              {nameInvalid && (
                <p className="text-xs text-red-500">Enter a name of 1 to {COVER_NAME_MAX_LENGTH} characters.</p>
              )}
            </WriteFieldset>

            <WriteOnly>
              {isDefault ? (
                <p className="text-sm text-muted">This is the platform default.</p>
              ) : (
                <button
                  type="button"
                  aria-label={`Set ${image.name} as default`}
                  disabled={busy}
                  onClick={() => void makeDefault()}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-accent hover:bg-indigo-50 disabled:opacity-40 ${panelFocusRing}`}
                >
                  <Star className="h-4 w-4" aria-hidden="true" />
                  Set as default
                </button>
              )}
            </WriteOnly>
          </div>

          {error && (
            <p role="alert" className="rounded-full bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
        </PanelShell>
      </SidePanel>
      {blocker.state === 'blocked' ? (
        <UnsavedChangesDialog onStay={() => blocker.reset()} onDiscard={() => blocker.proceed()} />
      ) : pendingClose ? (
        <UnsavedChangesDialog
          onStay={() => setPendingClose(false)}
          onDiscard={() => {
            setPendingClose(false);
            onClose();
          }}
        />
      ) : null}
      {confirmingDelete && (
        <ConfirmChangesDialog
          title={`Delete "${image.name}"?`}
          body={
            <p className="text-sm text-ink">
              Shops that have already picked this image keep their own copy — deleting it here does not affect
              them. It will no longer be offered to other shops.
            </p>
          }
          note="This cannot be undone."
          danger
          confirmLabel="Delete"
          confirmingLabel="Deleting…"
          onConfirm={() => void del()}
          onCancel={() => {
            setConfirmingDelete(false);
            setError(null);
          }}
          confirming={isDeleting}
          error={error}
        />
      )}
    </>
  );
}
