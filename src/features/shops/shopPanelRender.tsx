import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { ShopsPage } from '../../pages/ShopsPage';
import { ShopPanelRedirect } from './ShopPanelRedirect';

/** Mounts the real Shops route plus the redirect routes in a data router (the panel's unsaved-changes guard needs one). */
export function renderAt(url: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <div>DASHBOARD</div> },
      { path: '/shops', element: <ShopsPage /> },
      { path: '/shops/:shopId/orders', element: <ShopPanelRedirect section="orders" /> },
      { path: '/shops/:shopId/usage', element: <ShopPanelRedirect section="usage" /> },
      { path: '/shops/:shopId/subscription', element: <ShopPanelRedirect section="subscription" /> },
      { path: '/shops/:shopId/activity', element: <ShopPanelRedirect section="activity" /> },
    ],
    { initialEntries: [url] },
  );
  const result = render(<RouterProvider router={router} />);
  return { router, ...result };
}

export const loc = (router: ReturnType<typeof renderAt>['router']) =>
  router.state.location.pathname + router.state.location.search;
