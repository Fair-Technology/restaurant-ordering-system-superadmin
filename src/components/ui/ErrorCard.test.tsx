// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ErrorCard } from './ErrorCard';

afterEach(cleanup);

describe('ErrorCard', () => {
  it('shows the default message for a generic error, with no detail paragraph', () => {
    render(<ErrorCard resource="shops" error={{ status: 500 }} onRetry={() => {}} />);
    const alert = screen.getByRole('alert');
    expect(alert.querySelectorAll('p')).toHaveLength(1);
    expect(screen.getByText('Failed to load shops. Please try again.')).toBeTruthy();
  });

  it('works with no error at all', () => {
    render(<ErrorCard resource="owners" onRetry={() => {}} />);
    expect(screen.getByText('Failed to load owners. Please try again.')).toBeTruthy();
  });

  it('reads "You do not have access." for a 403, without the resource', () => {
    render(<ErrorCard resource="shops" error={{ status: 403, data: { error: 'nope' } }} onRetry={() => {}} />);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('You do not have access.');
    expect(alert.textContent).not.toContain('shops');
    expect(alert.textContent).not.toContain('nope');
  });

  it('shows the server-provided detail', () => {
    render(<ErrorCard resource="shops" error={{ status: 500, data: { error: 'Database is down' } }} onRetry={() => {}} />);
    expect(screen.getByText('Database is down')).toBeTruthy();
  });

  it('renders no detail for an empty server message', () => {
    render(<ErrorCard resource="shops" error={{ status: 500, data: { error: '' } }} onRetry={() => {}} />);
    expect(screen.getByRole('alert').querySelectorAll('p')).toHaveLength(1);
  });

  it('calls onRetry when "Try again" is clicked', () => {
    const onRetry = vi.fn();
    render(<ErrorCard resource="shops" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('disables the button and relabels it while retrying', () => {
    const onRetry = vi.fn();
    render(<ErrorCard resource="shops" onRetry={onRetry} retrying />);
    const button = screen.getByRole('button', { name: /retrying/i }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    fireEvent.click(button);
    expect(onRetry).not.toHaveBeenCalled();
  });
});
