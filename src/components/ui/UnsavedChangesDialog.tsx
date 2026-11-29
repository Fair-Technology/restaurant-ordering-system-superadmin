import { useEscapeKey } from './useEscapeKey';

interface Props {
  onStay: () => void;
  onDiscard: () => void;
}

/** Shown when the operator tries to leave a page with edits they have not saved. */
export function UnsavedChangesDialog({ onStay, onDiscard }: Props) {
  useEscapeKey(onStay);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onStay} data-testid="unsaved-backdrop" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-changes-title"
        className="relative bg-white rounded-2xl shadow-xl w-full max-w-sm"
      >
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 id="unsaved-changes-title" className="text-base font-semibold text-gray-900">Unsaved changes</h2>
        </div>
        <div className="px-6 py-4">
          <p className="text-sm text-gray-600">
            You have changes that haven&apos;t been saved. If you leave now, they&apos;ll be lost.
          </p>
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
          <button
            autoFocus
            onClick={onStay}
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            Stay
          </button>
          <button
            onClick={onDiscard}
            className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
          >
            Discard changes
          </button>
        </div>
      </div>
    </div>
  );
}
