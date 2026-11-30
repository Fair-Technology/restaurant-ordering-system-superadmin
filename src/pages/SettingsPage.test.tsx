// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  canWrite: true,
  config: { maxShopsDefault: 3, emailEnabled: true, scheduleHorizonDays: 4, auditLogRetentionDays: 1825, supportEmail: 'help@example.com', emailTransportConfigured: true } as Record<string, unknown>,
  saving: false,
  updateConfig: vi.fn(),
  preview: vi.fn(),
}));

vi.mock('../auth/platformAccess', () => ({ useCanWrite: () => h.canWrite }));
vi.mock('../features/layout/usePageTitle', () => ({ usePageTitle: () => undefined }));
vi.mock('../services/api', () => ({
  useGetShopByIdQuery: () => ({ data: undefined }),
  useGetSystemConfigQuery: () => ({ data: h.config }),
  useUpdateSystemConfigMutation: () => [h.updateConfig, { isLoading: h.saving }],
  useLazyPreviewAuditLogRetentionQuery: () => [h.preview],
}));

import { SettingsPage } from './SettingsPage';

const ok = () => ({ unwrap: () => Promise.resolve({}) });
const fail = (error: string) => ({ unwrap: () => Promise.reject({ data: { error } }) });

beforeEach(() => {
  h.canWrite = true;
  h.config = { maxShopsDefault: 3, emailEnabled: true, scheduleHorizonDays: 4, auditLogRetentionDays: 1825, supportEmail: 'help@example.com', emailTransportConfigured: true };
  h.saving = false;
  h.updateConfig.mockReset().mockReturnValue(ok());
  h.preview.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ wouldDeleteCount: 0 }) });
});
afterEach(cleanup);

describe('Order emails card', () => {
  const sw = () => screen.getByRole('switch', { name: 'Order emails' }) as HTMLButtonElement;

  it('renders the current state from the query', () => {
    render(<SettingsPage />);
    expect(sw().getAttribute('aria-checked')).toBe('true');
    cleanup();
    h.config = { ...h.config, emailEnabled: false };
    render(<SettingsPage />);
    expect(sw().getAttribute('aria-checked')).toBe('false');
  });

  it('requires confirmation to turn off, and sends only emailEnabled', async () => {
    render(<SettingsPage />);
    fireEvent.click(sw());
    expect(screen.getByText(/No emails will be sent until you turn this back on/)).toBeTruthy();
    expect(h.updateConfig).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Confirm'));
    await waitFor(() =>
      expect(h.updateConfig).toHaveBeenCalledWith({ updateSystemConfigRequestDto: { emailEnabled: false } }),
    );
    expect(await screen.findByText('Order emails turned off.')).toBeTruthy();
    expect(screen.queryByText('Confirm')).toBeNull();
  });

  it('cancel dismisses the confirmation without a request', () => {
    render(<SettingsPage />);
    fireEvent.click(sw());
    fireEvent.click(screen.getByText('Cancel'));
    expect(screen.queryByText('Confirm')).toBeNull();
    expect(h.updateConfig).not.toHaveBeenCalled();
  });

  it('turns on without confirmation', async () => {
    h.config = { ...h.config, emailEnabled: false };
    render(<SettingsPage />);
    fireEvent.click(sw());
    expect(screen.queryByText('Confirm')).toBeNull();
    await waitFor(() =>
      expect(h.updateConfig).toHaveBeenCalledWith({ updateSystemConfigRequestDto: { emailEnabled: true } }),
    );
  });

  it('shows the not-configured note only when emailTransportConfigured is false', () => {
    render(<SettingsPage />);
    expect(screen.queryByText(/Email sending is not configured/)).toBeNull();
    cleanup();
    h.config = { ...h.config, emailTransportConfigured: false };
    render(<SettingsPage />);
    expect(screen.getByText(/Email sending is not configured/)).toBeTruthy();
  });

  it('disables the toggle and shows Saving... while in flight', () => {
    h.saving = true;
    render(<SettingsPage />);
    expect(sw().disabled).toBe(true);
    expect(screen.getAllByText('Saving...').length).toBeGreaterThan(0);
  });

  it('shows the server error and keeps the last known-good state on failure', async () => {
    h.config = { ...h.config, emailEnabled: false };
    h.updateConfig.mockReturnValue(fail('Email service unavailable'));
    render(<SettingsPage />);
    fireEvent.click(sw());
    await waitFor(() => expect(screen.getByText('Email service unavailable')).toBeTruthy());
    expect(sw().getAttribute('aria-checked')).toBe('false');
  });

  it('is disabled for read-only operators', () => {
    h.canWrite = false;
    render(<SettingsPage />);
    expect(sw().matches(':disabled')).toBe(true);
  });
});

describe('Order ahead limit card', () => {
  const field = () => screen.getByLabelText('Order ahead limit (days)') as HTMLInputElement;
  const saveBtn = () => screen.getByText('Save') as HTMLButtonElement;

  it('renders the current value', () => {
    render(<SettingsPage />);
    expect(field().value).toBe('4');
    expect(saveBtn().disabled).toBe(true); // unchanged
  });

  it('rejects 0, 7 and non-integer values', () => {
    render(<SettingsPage />);
    for (const bad of ['0', '7', '2.5']) {
      fireEvent.change(field(), { target: { value: bad } });
      expect(saveBtn().disabled).toBe(true);
      expect(screen.getByText('Enter a whole number from 1 to 6.')).toBeTruthy();
    }
  });

  it('saves a valid value and shows success', async () => {
    render(<SettingsPage />);
    fireEvent.change(field(), { target: { value: '2' } });
    expect(saveBtn().disabled).toBe(false);
    fireEvent.click(saveBtn());
    await waitFor(() =>
      expect(h.updateConfig).toHaveBeenCalledWith({ updateSystemConfigRequestDto: { scheduleHorizonDays: 2 } }),
    );
    expect(await screen.findByText('Order ahead limit updated.')).toBeTruthy();
  });

  it('shows the server error when the mutation rejects', async () => {
    h.updateConfig.mockReturnValue(fail('Horizon too large'));
    render(<SettingsPage />);
    fireEvent.change(field(), { target: { value: '2' } });
    fireEvent.click(saveBtn());
    await waitFor(() => expect(screen.getByText('Horizon too large')).toBeTruthy());
  });
});

describe('Activity log retention card', () => {
  const days = () => screen.getByLabelText('Retention days') as HTMLInputElement;
  const saveBtn = () => screen.getByText('Save retention') as HTMLButtonElement;
  const previewReturns = (n: number) =>
    h.preview.mockReturnValue({ unwrap: () => Promise.resolve({ wouldDeleteCount: n }) });

  it('renders the current value in days mode', () => {
    render(<SettingsPage />);
    expect(days().value).toBe('1825');
    expect(days().disabled).toBe(false);
    expect(saveBtn().disabled).toBe(true);
  });

  it('renders Unlimited mode when the value is -1', () => {
    h.config = { ...h.config, auditLogRetentionDays: -1 };
    render(<SettingsPage />);
    expect((screen.getByLabelText('Unlimited') as HTMLInputElement).checked).toBe(true);
    expect(days().disabled).toBe(true);
  });

  it('saves Unlimited as -1 without confirmation', async () => {
    render(<SettingsPage />);
    fireEvent.click(screen.getByLabelText('Unlimited'));
    fireEvent.click(saveBtn());
    await waitFor(() =>
      expect(h.updateConfig).toHaveBeenCalledWith({ updateSystemConfigRequestDto: { auditLogRetentionDays: -1 } }),
    );
    expect(h.preview).toHaveBeenCalledWith({ days: 'unlimited' });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(await screen.findByText('Activity log retention updated.')).toBeTruthy();
  });

  it('asks for confirmation with the exact count before updating, then Confirm saves', async () => {
    previewReturns(1284);
    render(<SettingsPage />);
    fireEvent.change(days(), { target: { value: '365' } });
    fireEvent.click(saveBtn());
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('permanently delete 1,284 activity log entries older than 365 days');
    expect(h.preview).toHaveBeenCalledWith({ days: '365' });
    expect(h.updateConfig).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByText('Confirm')[0]);
    await waitFor(() =>
      expect(h.updateConfig).toHaveBeenCalledWith({ updateSystemConfigRequestDto: { auditLogRetentionDays: 365 } }),
    );
    expect(await screen.findByText('Activity log retention updated.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Cancel dismisses the confirmation without saving', async () => {
    previewReturns(5);
    render(<SettingsPage />);
    fireEvent.change(days(), { target: { value: '365' } });
    fireEvent.click(saveBtn());
    await screen.findByText(/permanently delete 5 activity log entries/);
    fireEvent.click(screen.getByText('Cancel'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(h.updateConfig).not.toHaveBeenCalled();
  });

  it('rejects values below 90 without calling preview or update', () => {
    render(<SettingsPage />);
    for (const bad of ['89', '0', '100.5']) {
      fireEvent.change(days(), { target: { value: bad } });
      expect(saveBtn().disabled).toBe(true);
      expect(days().getAttribute('aria-invalid')).toBe('true');
      expect(screen.getByText('Enter a whole number of at least 90 days.')).toBeTruthy();
    }
    expect(h.preview).not.toHaveBeenCalled();
    expect(h.updateConfig).not.toHaveBeenCalled();
  });

  it('shows an error and no confirmation when the preview fails', async () => {
    h.preview.mockReturnValue({ unwrap: () => Promise.reject({ data: { error: 'Preview broke' } }) });
    render(<SettingsPage />);
    fireEvent.change(days(), { target: { value: '365' } });
    fireEvent.click(saveBtn());
    expect(await screen.findByText('Preview broke')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(h.updateConfig).not.toHaveBeenCalled();
  });
});

describe('Support email card', () => {
  const input = () => screen.getByLabelText('Support email', { selector: 'input' }) as HTMLInputElement;
  const saveBtn = () => screen.getByText('Save support email') as HTMLButtonElement;
  const type = (v: string) => fireEvent.change(input(), { target: { value: v } });

  it('renders the current value with Save disabled', () => {
    render(<SettingsPage />);
    expect(input().value).toBe('help@example.com');
    expect(saveBtn().disabled).toBe(true);
  });

  it('rejects an invalid email: error shown, Save disabled, no request', () => {
    render(<SettingsPage />);
    type('not-an-email');
    expect(screen.getByText('Enter a valid email address, or leave it empty.')).toBeTruthy();
    expect(saveBtn().disabled).toBe(true);
    fireEvent.click(saveBtn());
    expect(h.updateConfig).not.toHaveBeenCalled();
  });

  it('accepts empty to clear it and sends only supportEmail', async () => {
    render(<SettingsPage />);
    type('');
    expect(screen.queryByText('Enter a valid email address, or leave it empty.')).toBeNull();
    expect(saveBtn().disabled).toBe(false);
    fireEvent.click(saveBtn());
    await waitFor(() =>
      expect(h.updateConfig).toHaveBeenCalledWith({ updateSystemConfigRequestDto: { supportEmail: '' } }),
    );
    expect(await screen.findByText('Support email cleared.')).toBeTruthy();
  });

  it('sends the trimmed value and shows a success message', async () => {
    render(<SettingsPage />);
    type('  new@example.com ');
    fireEvent.click(saveBtn());
    await waitFor(() =>
      expect(h.updateConfig).toHaveBeenCalledWith({ updateSystemConfigRequestDto: { supportEmail: 'new@example.com' } }),
    );
    expect(await screen.findByText('Support email updated.')).toBeTruthy();
  });

  it('surfaces a server rejection and keeps the draft', async () => {
    h.updateConfig.mockReturnValue(fail('Server says no'));
    render(<SettingsPage />);
    type('new@example.com');
    fireEvent.click(saveBtn());
    expect(await screen.findByText('Server says no')).toBeTruthy();
    expect(input().value).toBe('new@example.com');
  });
});

describe('SettingsPage layout', () => {
  it('caps the settings card at the Legal page content width, left-aligned', () => {
    const { container } = render(<SettingsPage />);
    const card = container.querySelector('.glass-card');
    expect(card?.className).toContain('max-w-[720px]');
    expect(card?.className).not.toContain('mx-auto');
  });
});
