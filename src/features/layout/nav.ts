import {
  LayoutDashboard,
  Store,
  Users,
  ShoppingBag,
  CreditCard,
  FileEdit,
  Lock,
  ListChecks,
  Scale,
  AlertTriangle,
  ShieldAlert,
  Settings,
  ImagePlus,
  type LucideIcon,
} from 'lucide-react';

export type NavKey =
  | 'dashboard'
  | 'shops'
  | 'owners'
  | 'orders'
  | 'changeRequests'
  | 'declineWatch'
  | 'contentReports'
  | 'plans'
  | 'roles'
  | 'referenceLists'
  | 'legal'
  | 'coverImages'
  | 'settings';

export interface NavItem {
  key: NavKey;
  label: string;
  /** Route. `orders` is shop-scoped, so its path is built from the open shop (see Sidebar). */
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

export interface NavGroup {
  key: string;
  /** Uppercase heading shown above the items. */
  label: string;
  items: NavItem[];
}

const item = (key: NavKey, label: string, to: string, icon: LucideIcon, end = false): NavItem => ({ key, label, to, icon, end });

/** Standalone items above the groups (no group label). */
export const sidebarTopItems: NavItem[] = [item('dashboard', 'Dashboard', '/', LayoutDashboard, true)];

export const navGroups: NavGroup[] = [
  {
    key: 'restaurants',
    label: 'Restaurants',
    items: [
      item('shops', 'Shops', '/shops', Store),
      item('owners', 'Owners', '/owners', Users),
      item('orders', 'Orders', '/orders', ShoppingBag),
      item('changeRequests', 'Change Requests', '/name-change-requests', FileEdit),
    ],
  },
  {
    key: 'watch',
    label: 'Watch',
    items: [
      item('declineWatch', 'Decline watch', '/rejection-watch', AlertTriangle),
      item('contentReports', 'Content reports', '/content-reports', ShieldAlert),
    ],
  },
  {
    key: 'platform',
    label: 'Platform',
    items: [
      item('plans', 'Plans', '/plans', CreditCard),
      item('roles', 'Roles', '/role-permissions', Lock),
      item('referenceLists', 'Food & tax lists', '/reference-lists', ListChecks),
      item('legal', 'Legal', '/platform-legal', Scale),
      item('coverImages', 'Cover images', '/cover-images', ImagePlus),
    ],
  },
];

/** Own line after the groups, not inside one. */
export const sidebarSettingsItems: NavItem[] = [item('settings', 'Settings', '/settings', Settings)];
