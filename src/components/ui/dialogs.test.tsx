import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ConfirmChangesDialog } from './ConfirmChangesDialog';
import { UnsavedChangesDialog } from './UnsavedChangesDialog';

describe('UnsavedChangesDialog', () => {
  it('is an aria-modal dialog with Stay and Discard changes', () => {
    const html = renderToStaticMarkup(<UnsavedChangesDialog onStay={vi.fn()} onDiscard={vi.fn()} />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('Unsaved changes');
    expect(html).toContain('Stay');
    expect(html).toContain('Discard changes');
  });
});

describe('ConfirmChangesDialog', () => {
  const base = { title: 'Save things?', note: 'Applies to every restaurant.', onConfirm: vi.fn(), onCancel: vi.fn() };

  it('lists the changes, the note and both buttons', () => {
    const html = renderToStaticMarkup(
      <ConfirmChangesDialog {...base} changes={['A changed', 'B changed']} confirming={false} />,
    );
    expect(html).toContain('Save things?');
    expect(html).toContain('<li>A changed</li>');
    expect(html).toContain('<li>B changed</li>');
    expect(html).toContain('Applies to every restaurant.');
    expect(html).toContain('Cancel');
    expect(html).toContain('Confirm');
    expect(html).not.toContain('disabled=""');
  });

  it('says so when there are no changes', () => {
    const html = renderToStaticMarkup(<ConfirmChangesDialog {...base} changes={[]} confirming={false} />);
    expect(html).toContain('No changes detected.');
    expect(html).not.toContain('<ul');
  });

  it('shows the error inline', () => {
    const html = renderToStaticMarkup(
      <ConfirmChangesDialog {...base} changes={['x']} confirming={false} error="Boom" />,
    );
    expect(html).toContain('Boom');
  });

  it('disables both buttons and shows Saving… while confirming', () => {
    const html = renderToStaticMarkup(<ConfirmChangesDialog {...base} changes={['x']} confirming />);
    expect(html).toContain('Saving…');
    expect(html.match(/disabled=""/g)).toHaveLength(2);
  });

  it('renders body instead of the changes list', () => {
    const html = renderToStaticMarkup(
      <ConfirmChangesDialog {...base} changes={['zzchange']} body={<p>Custom copy</p>} confirming={false} />,
    );
    expect(html).toContain('Custom copy');
    expect(html).not.toContain('zzchange');
    expect(html).not.toContain('No changes detected.');
  });

  it('uses red confirm styling when danger, accent otherwise', () => {
    const danger = renderToStaticMarkup(<ConfirmChangesDialog {...base} danger confirming={false} />);
    expect(danger).toContain('bg-red-600 text-white hover:bg-red-700');
    expect(danger).not.toContain('hover:bg-accent-strong');
    const plain = renderToStaticMarkup(<ConfirmChangesDialog {...base} confirming={false} />);
    expect(plain).toContain('hover:bg-accent-strong');
    expect(plain).not.toContain('bg-red-600');
  });

  it('supports custom confirm and confirming labels', () => {
    const idle = renderToStaticMarkup(
      <ConfirmChangesDialog {...base} confirmLabel="Delete" confirmingLabel="Deleting…" confirming={false} />,
    );
    expect(idle).toContain('Delete');
    expect(idle).not.toContain('Confirm<');
    const busy = renderToStaticMarkup(
      <ConfirmChangesDialog {...base} confirmLabel="Delete" confirmingLabel="Deleting…" confirming />,
    );
    expect(busy).toContain('Deleting…');
  });
});
