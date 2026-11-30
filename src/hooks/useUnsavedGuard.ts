import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';

/**
 * Warns before unsaved edits are lost: the browser's native beforeunload prompt for tab
 * close/reload, and the router's blocker (rendered as an in-page dialog by the caller) for
 * in-app navigation to a different path (or, with `includeSearch`, a different query string, for
 * panels whose open/section state lives in the URL). `isDirty` is read through a ref kept in sync by an
 * effect, so neither listener needs to be re-attached on every keystroke.
 */
export function useUnsavedGuard(isDirty: boolean, { includeSearch = false }: { includeSearch?: boolean } = {}) {
  const dirtyRef = useRef(isDirty);
  useEffect(() => {
    dirtyRef.current = isDirty;
  }, [isDirty]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  return useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirtyRef.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        (includeSearch && currentLocation.search !== nextLocation.search)),
  );
}
