// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter, useNavigate } from 'react-router-dom';
import { useUnsavedGuard } from './useUnsavedGuard';

function Page({ dirty }: { dirty: boolean }) {
  const blocker = useUnsavedGuard(dirty);
  const navigate = useNavigate();
  return (
    <div>
      <button onClick={() => navigate('/other')}>go</button>
      {blocker.state === 'blocked' && <button onClick={() => blocker.proceed()}>discard</button>}
    </div>
  );
}

function setup(dirty: boolean) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <Page dirty={dirty} /> },
      { path: '/other', element: <p>other page</p> },
    ],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={router} />);
}

describe('useUnsavedGuard under a data router', () => {
  afterEach(cleanup);

  it('lets navigation through when clean', () => {
    setup(false);
    fireEvent.click(screen.getByText('go'));
    expect(screen.getByText('other page')).toBeTruthy();
  });

  it('blocks navigation while dirty until the user discards', () => {
    setup(true);
    fireEvent.click(screen.getByText('go'));
    expect(screen.queryByText('other page')).toBeNull();
    fireEvent.click(screen.getByText('discard'));
    expect(screen.getByText('other page')).toBeTruthy();
  });

  it('asks the browser to confirm a tab close only while dirty', () => {
    setup(true);
    const dirtyEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirtyEvent);
    expect(dirtyEvent.defaultPrevented).toBe(true);
    cleanup();
    setup(false);
    const cleanEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cleanEvent);
    expect(cleanEvent.defaultPrevented).toBe(false);
  });
});
