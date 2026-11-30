import { createBrowserRouter } from 'react-router-dom';
import { ShopPanelRedirect } from '../features/shops/ShopPanelRedirect';
import { PlanPanelRedirect } from '../features/plans/PlanPanelRedirect';
import { Layout } from '../components/layout/Layout';
import { RequireAuth } from '../auth/RequireAuth';
import { LoginPage } from '../pages/LoginPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ShopsPage } from '../pages/ShopsPage';
import { OwnersPage } from '../pages/OwnersPage';
import { RejectionWatchPage } from '../pages/RejectionWatchPage';
import { PlansPage } from '../pages/PlansPage';
import { NameChangeRequestsPage } from '../pages/NameChangeRequestsPage';
import { SettingsPage } from '../pages/SettingsPage';
import { ContentReportsPage } from '../pages/ContentReportsPage';
import { RolePermissionsPage } from '../pages/RolePermissionsPage';
import { ReferenceListsPage } from '../pages/ReferenceListsPage';
import { PlatformLegalPage } from '../pages/PlatformLegalPage';
import { CoverImagesPage } from '../pages/CoverImagesPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { RouteErrorPage } from '../pages/RouteErrorPage';

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
    errorElement: <RouteErrorPage />,
  },
  {
    path: '/',
    element: (
      <RequireAuth>
        <Layout />
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'shops', element: <ShopsPage /> },
      { path: 'owners', element: <OwnersPage /> },
      { path: 'shops/:shopId/orders', element: <ShopPanelRedirect section="orders" /> },
      { path: 'shops/:shopId/activity', element: <ShopPanelRedirect section="activity" /> },
      { path: 'shops/:shopId/subscription', element: <ShopPanelRedirect section="subscription" /> },
      { path: 'shops/:shopId/usage', element: <ShopPanelRedirect section="usage" /> },
      { path: 'rejection-watch', element: <RejectionWatchPage /> },
      { path: 'plans', element: <PlansPage /> },
      { path: 'plans/:planId', element: <PlanPanelRedirect section="details" /> },
      { path: 'plans/:planId/pricing', element: <PlanPanelRedirect section="pricing" /> },
      { path: 'role-permissions', element: <RolePermissionsPage /> },
      { path: 'reference-lists', element: <ReferenceListsPage /> },
      { path: 'platform-legal', element: <PlatformLegalPage /> },
      { path: 'cover-images', element: <CoverImagesPage /> },
      { path: 'name-change-requests', element: <NameChangeRequestsPage /> },
      { path: 'content-reports', element: <ContentReportsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
