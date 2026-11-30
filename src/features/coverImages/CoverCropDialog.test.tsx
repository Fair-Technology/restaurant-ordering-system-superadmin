// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { useEffect } from 'react';

function FakeCropper({ onCropSizeChange }: { onCropSizeChange: (s: { width: number; height: number }) => void }) {
  useEffect(() => onCropSizeChange({ width: 600, height: 120 }), [onCropSizeChange]);
  return <div data-testid="cropper" />;
}
vi.mock('react-easy-crop', () => ({ default: FakeCropper }));

import { CoverCropDialog } from './CoverCropDialog';

afterEach(cleanup);

function renderDialog() {
  return render(
    <CoverCropDialog
      imageUrl="blob:x"
      image={document.createElement('img')}
      onConfirm={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
}

describe('CoverCropDialog "Visible on phones" label', () => {
  it('sits below the picture box, not inside it or the dimmed/dashed overlay', () => {
    renderDialog();
    const label = screen.getByText('Visible on phones');
    const pictureBox = screen.getByTestId('cropper').parentElement as HTMLElement;
    const overlay = pictureBox.querySelector('[aria-hidden="true"]') as HTMLElement;
    expect(overlay).toBeTruthy();
    expect(overlay.querySelector('.border-dashed')).toBeTruthy();
    expect(pictureBox.contains(label)).toBe(false);
    expect(overlay.contains(label)).toBe(false);
    expect(pictureBox.nextElementSibling).toBe(label);
    expect(label.className).not.toMatch(/\babsolute\b/);
  });
});
