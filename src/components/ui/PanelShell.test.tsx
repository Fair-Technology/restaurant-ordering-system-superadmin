import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PanelShell, PanelSaveStatus, PanelDiscardSave } from './PanelShell';

function render() {
  return renderToStaticMarkup(
    <PanelShell
      onClose={() => {}}
      closeLabel="Close"
      title="T"
      navLabel="Sections"
      sections={[{ key: 'a', label: 'A', status: { text: 'ok' } }]}
      activeSection="a"
      onSectionChange={() => {}}
      footerLeft={<button type="button">Delete</button>}
      footerRight={
        <>
          <PanelSaveStatus dirty unsavedText="Unsaved" savedText="Saved" />
          <PanelDiscardSave dirty isSaving={false} onDiscard={() => {}} onSave={() => {}} discardLabel="Discard" saveLabel="Save changes" />
        </>
      }
    >
      body
    </PanelShell>,
  );
}

const html = render();
const tag = (re: RegExp) => html.match(re)![0];
const statusTag = () => tag(/<span role="status"[^>]*>/);
const buttonTags = () => [...html.matchAll(/<button[^>]*>(Discard|Save changes)<\/button>/g)].map((m) => m[0]);

describe('PanelShell footer at phone widths (320px)', () => {
  it('stacks status above the buttons below sm and restores one row at sm', () => {
    expect(statusTag()).toContain('w-full');
    expect(statusTag()).toContain('sm:w-auto');
    const right = tag(/<div class="[^"]*sm:flex-row[^"]*">/);
    expect(right).toContain('flex-col');
    expect(html).not.toContain('justify-between');
  });

  it('renders both buttons, visible, sharing one full-width row without clipping', () => {
    const tags = buttonTags();
    expect(tags).toHaveLength(2);
    expect(html).toContain('<div class="flex w-full gap-2 sm:w-auto sm:flex-none sm:gap-3"><button');
    for (const b of tags) {
      expect(b).toContain('flex-1');
      expect(b).toContain('min-w-0');
      expect(b).toContain('whitespace-nowrap');
      expect(b).not.toMatch(/\bhidden\b/);
    }
  });

  it('uses a 44px (h-11) tap height on both buttons, never h-10', () => {
    for (const b of buttonTags()) {
      expect(b).toMatch(/\bh-11\b/);
      expect(b).not.toMatch(/\bh-10\b/);
    }
  });
});
