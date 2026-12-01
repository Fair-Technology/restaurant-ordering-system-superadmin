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
  nextAppliesFrom: '2027-02-01',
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

  const ver = (over: object = {}) => ({
    version: '3f9c1d2e-0000-4000-8000-000000000001',
    versionLabel: 'Version 1',
    text: { de: LONG, en: '' },
    publishedAt: '2026-01-01T00:00:00Z',
    publishedBy: '11111111-2222-3333-4444-555555555555',
    publishedByLabel: 'Alice',
    ...over,
  });

  it('shows the current version and history using readable labels', () => {
    const v = ver();
    terms = base({ current: v, history: [v] });
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    const history = screen.getByTestId('terms-history').textContent ?? '';
    expect(history).toContain('Version 1');
    expect(history).toContain('Alice');
    expect(history).not.toContain(v.version);
    expect(history).not.toContain(v.publishedBy);
  });

  it('current-version line shows the labels, not the raw ids', () => {
    const v = ver();
    terms = base({ current: v, history: [v] });
    const { container } = render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    const text = container.textContent ?? '';
    expect(text).toMatch(/Current version Version 1, published .* by Alice\./);
    expect(text).not.toContain(v.version);
    expect(text).not.toContain(v.publishedBy);
  });

  it('renders the fallback label when the publisher cannot be resolved', () => {
    const v = ver({ publishedByLabel: 'Platform operator' });
    terms = base({ current: v, history: [v] });
    const { container } = render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    expect(container.textContent).toMatch(/by Platform operator\./);
    expect(screen.getByTestId('terms-history').textContent).toContain('Platform operator');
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
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'en' } });
    fireEvent.change(screen.getByLabelText('English text (optional)'), { target: { value: 'hi' } });
    fireEvent.click(saveBtn());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(save).toHaveBeenCalledWith({ body: { de: LONG, en: 'hi' } });
    await waitFor(() => expect(screen.getByText('Draft saved.')).toBeTruthy());
    expect(publish).not.toHaveBeenCalled();
  });

  it('marks a language with no text in the picker and clears the marker once typed', () => {
    terms = base({ draft: { de: LONG, en: '' } });
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    const optionText = (v: string) =>
      (screen.getByLabelText('Language') as HTMLSelectElement).querySelector(`option[value="${v}"]`)!.textContent ?? '';
    expect(optionText('en')).toContain('missing text');
    expect(optionText('de')).not.toContain('missing text');
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'en' } });
    fireEvent.change(screen.getByLabelText('English text (optional)'), { target: { value: 'hi' } });
    expect(optionText('en')).not.toContain('missing text');
  });

  it('keeps each language text separate when switching the picker back and forth', () => {
    terms = base();
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'en' } });
    fireEvent.change(screen.getByLabelText('English text (optional)'), { target: { value: 'hello' } });
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'de' } });
    expect(de().value).toBe(LONG);
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'en' } });
    expect((screen.getByLabelText('English text (optional)') as HTMLTextAreaElement).value).toBe('hello');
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
    // First publish: nothing has accepted yet, so no running restaurant is affected.
    expect(screen.getByRole('dialog').textContent).toMatch(/never taken offline/);
    expect(screen.getByRole('dialog').textContent).toMatch(/next switch-on/);
    expect(screen.getByRole('dialog').textContent).not.toMatch(/Feb 2027/);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(publish).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('on a republish, states the date owners must accept from', () => {
    const v = ver();
    terms = base({ current: v, history: [v], nextAppliesFrom: '2027-02-01' });
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    fireEvent.click(publishBtn());
    const text = screen.getByRole('dialog').textContent;
    expect(text).toMatch(/told in their admin now/);
    expect(text).toMatch(/accept from 1 Feb 2027/);
    expect(text).toMatch(/can't switch on without accepting/);
    expect(text).toMatch(/not accepted by 1 Feb 2027 is taken offline/);
    expect(text).toMatch(/emailed/);
    expect(text).not.toMatch(/never taken offline/);
  });

  it('on a republish without a date, never prints a guessed date', () => {
    const v = ver();
    terms = base({ current: v, history: [v], nextAppliesFrom: '' });
    render(<PlatformTermsSection onDirtyChange={vi.fn()} />);
    fireEvent.click(publishBtn());
    const text = screen.getByRole('dialog').textContent ?? '';
    expect(text).toMatch(/must accept before an offline restaurant can switch on again/);
    expect(text).not.toMatch(/[A-Z][a-z]{2}\w* \d{4}|\d{4}|Invalid/);
    expect(text).toMatch(/has not accepted is taken offline/);
    expect(text).toMatch(/emailed/);
    expect(text).not.toMatch(/never taken offline/);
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
