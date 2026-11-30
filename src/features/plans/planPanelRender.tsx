import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { PlansPage } from '../../pages/PlansPage';
import { PlanPanelRedirect } from './PlanPanelRedirect';

/** Mounts the real Plans route plus the redirect routes in a data router (the panel's unsaved-changes guard needs one). */
export function renderAt(url: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <div>DASHBOARD</div> },
      { path: '/plans', element: <PlansPage /> },
      { path: '/plans/:planId', element: <PlanPanelRedirect section="details" /> },
      { path: '/plans/:planId/pricing', element: <PlanPanelRedirect section="pricing" /> },
    ],
    { initialEntries: [url] },
  );
  const result = render(<RouterProvider router={router} />);
  return { router, ...result };
}

export const loc = (router: ReturnType<typeof renderAt>['router']) =>
  router.state.location.pathname + router.state.location.search;
