import { useEscapeKey } from './useEscapeKey';

interface Props {
  title: string;
  changes: string[];
  note: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirming: boolean;
  error?: string | null;
}

/** In-page confirmation shown before a platform-wide save: lists the changes in plain words. */
export function ConfirmChangesDialog({ title, changes, note, onConfirm, onCancel, confirming, error }: Props) {
  // A save in flight can't be abandoned mid-request.
  useEscapeKey(() => {
    if (!confirming) onCancel();
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40"
        onClick={() => {
          if (!confirming) onCancel();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-changes-title"
        className="relative overflow-hidden rounded-2xl border border-line bg-white shadow-xl w-full max-w-md"
      >
        <div className="px-4 py-3 border-b border-line-soft">
          <h2 id="confirm-changes-title" className="text-base font-semibold text-ink">{title}</h2>
        </div>
        <div className="px-4 py-3 space-y-3 max-h-[60vh] overflow-y-auto">
          {changes.length === 0 ? (
            <p className="text-sm text-muted">No changes detected.</p>
          ) : (
            <ul className="list-disc pl-5 space-y-1 text-sm text-ink">
              {changes.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          )}
          <p className="text-sm font-semibold text-amber-700">{note}</p>
          {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
        </div>
        <div className="px-4 py-3 border-t border-line-soft flex justify-end gap-2">
          <button
            onClick={onCancel}
            disabled={confirming}
            className="border border-line text-ink px-4 py-2 rounded-full text-sm font-medium hover:bg-cream disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={confirming}
            className="bg-accent text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-accent-strong disabled:opacity-50 transition-colors"
          >
            {confirming ? 'Saving…' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}
