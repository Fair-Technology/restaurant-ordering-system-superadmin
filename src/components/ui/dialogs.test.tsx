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
});
