// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => true }));

const save = vi.fn();
const publish = vi.fn();
let terms: unknown;
vi.mock('../services/api', () => ({
  useGetPlatformTermsAdminQuery: () => ({ data: terms, isLoading: false, isError: false }),
  useSavePlatformTermsDraftMutation: () => [save, { isLoading: false }],
  usePublishPlatformTermsMutation: () => [publish, { isLoading: false }],
}));

import { PlatformTermsSection } from './PlatformTermsSection';

const LONG = 'x'.repeat(60);
const base = (over: object = {}) => ({
  draft: { de: LONG, en: '' },
  current: null,
  history: [],
  updatedAt: null,
  updatedBy: null,
  ...over,
});
const de = () => screen.getByLabelText('German text (required)') as HTMLTextAreaElement;
const saveBtn = () => screen.getByRole('button', { name: 'Save draft' }) as HTMLButtonElement;
const publishBtn = () => screen.getByRole('button', { name: 'Publish' }) as HTMLButtonElement;

describe('PlatformTermsSection', () => {
  afterEach(() => {
    cleanup();
    save.mockReset();
    publish.mockReset();
  });

  it('says nothing is published yet', () => {
    terms = base();
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    expect(screen.getByText(/Nothing published yet/)).toBeTruthy();
  });

  it('shows the current version and history', () => {
    const v = { version: 'v1', text: { de: LONG, en: '' }, publishedAt: '2026-01-01T00:00:00Z', publishedBy: 'alice' };
    terms = base({ current: v, history: [v] });
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    expect(screen.getByTestId('terms-history').textContent).toContain('alice');
  });

  it('tracks dirty state: Save draft gated, badge shown, parent notified, Publish disabled while dirty', () => {
    terms = base();
    const onDirty = vi.fn();
    render(<PlatformTermsSection onDirtyChange={onDirty} />);
    expect(saveBtn().disabled).toBe(true);
    expect(publishBtn().disabled).toBe(false);
    fireEvent.change(de(), { target: { value: LONG + 'y' } });
    expect(saveBtn().disabled).toBe(false);
    expect(screen.getByText('Not saved yet')).toBeTruthy();
    expect(publishBtn().disabled).toBe(true);
    expect(onDirty).toHaveBeenLastCalledWith(true);
    fireEvent.change(de(), { target: { value: LONG } });
    expect(saveBtn().disabled).toBe(true);
    expect(onDirty).toHaveBeenLastCalledWith(false);
  });

  it('saves the draft without a confirm dialog and sends both languages', async () => {
    terms = base();
    save.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('English text (optional)'), { target: { value: 'hi' } });
    fireEvent.click(saveBtn());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(save).toHaveBeenCalledWith({ body: { de: LONG, en: 'hi' } });
    await waitFor(() => expect(screen.getByText('Draft saved.')).toBeTruthy());
    expect(publish).not.toHaveBeenCalled();
  });

  it('keeps edits when saving fails', async () => {
    terms = base();
    save.mockReturnValue({ unwrap: () => Promise.reject({ data: { error: 'Nope' } }) });
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    fireEvent.change(de(), { target: { value: LONG + 'z' } });
    fireEvent.click(saveBtn());
    await waitFor(() => expect(screen.getByText('Nope')).toBeTruthy());
    expect(de().value).toBe(LONG + 'z');
  });

  it('disables Publish under 50 trimmed German characters, even when saved', () => {
    terms = base({ draft: { de: '  ' + 'a'.repeat(49) + '  ', en: '' } });
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    expect(publishBtn().disabled).toBe(true);
  });

  it('publishes only after confirming, with the every-restaurant warning', async () => {
    terms = base();
    publish.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    fireEvent.click(publishBtn());
    expect(publish).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog').textContent).toMatch(/every restaurant/);
    expect(screen.getByRole('dialog').textContent).toMatch(/never taken offline/);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(publish).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('surfaces a publish error in the dialog', async () => {
    terms = base();
    publish.mockReturnValue({ unwrap: () => Promise.reject({ data: { error: 'Too short' } }) });
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    fireEvent.click(publishBtn());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Too short'));
  });
});
