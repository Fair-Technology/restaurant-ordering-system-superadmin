/** Polite "Not saved yet" hint shown next to a Save button while the draft differs from the server value. */
export function UnsavedBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span role="status" aria-live="polite" className="text-xs font-medium text-amber-700">
      Not saved yet
    </span>
  );
}
