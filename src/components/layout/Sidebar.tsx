import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useMatch, useSearchParams } from 'react-router-dom';
import { shopPanelPath } from '../../features/shops/shopPanelRoute';
import { useMsal } from '@azure/msal-react';
import { LogOut, UserCircle, X } from 'lucide-react';
import { navGroups, sidebarSettingsItems, sidebarTopItems, type NavItem } from '../../features/layout/nav';

/** Tailwind `md` breakpoint. Keep in sync with the `md:` classes below. */
const DESKTOP_QUERY = '(min-width: 768px)';

const ROW =
  'flex h-11 items-center gap-2.5 rounded-[9px] px-2.5 text-sm md:h-9 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `${ROW} transition-colors ${
    isActive ? 'bg-sand font-bold text-ink' : 'font-medium text-ink/80 hover:bg-cream hover:text-ink'
  }`;

type SidebarProps = {
  /** Drawer state below the `md` breakpoint. Ignored from `md` up, where the sidebar is always shown. */
  open?: boolean;
  onClose?: () => void;
};

export function Sidebar({ open = false, onClose }: SidebarProps) {
  const { accounts, instance } = useMsal();
  const account = accounts[0];
  const shopMatch = useMatch('/shops/:shopId/*');
  // A shop is open either by a legacy /shops/:shopId/... path or, now, as the Shops panel (/shops?shop=<id>).
  const [searchParams] = useSearchParams();
  const { pathname } = useLocation();
  const panelShopId = pathname === '/shops' ? searchParams.get('shop') : null;
  const shopId = shopMatch?.params.shopId ?? panelShopId ?? undefined;
  const ordersOpen = panelShopId !== null && searchParams.get('section') === 'orders';

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window === 'undefined' ? false : window.matchMedia(DESKTOP_QUERY).matches,
  );
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const mql = window.matchMedia(DESKTOP_QUERY);
    const onChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  // Move focus into the drawer when it opens.
  useEffect(() => {
    if (open) closeButtonRef.current?.focus();
  }, [open]);

  // Below md a closed drawer is only translated off-screen; `inert` removes it from the
  // tab order and accessibility tree. It must never apply from md up, where it is always shown.
  const closedOnMobile = !isDesktop && !open;

  const handleSignOut = () => {
    instance.logoutRedirect();
  };

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    if (item.key === 'orders') {
      // Orders is per shop: only a link while a shop is open.
      return shopId ? (
        // A plain Link, not NavLink: the route is /shops for every panel section, so NavLink would always mark
        // it current. Only the panel's Orders section counts as "on Orders".
        <Link
          key={item.key}
          to={shopPanelPath(shopId, 'orders')}
          aria-current={ordersOpen ? 'page' : undefined}
          className={navLinkClass({ isActive: ordersOpen })}
          onClick={onClose}
        >
          <Icon className="w-[17px] h-[17px] flex-shrink-0" aria-hidden="true" />
          {item.label}
        </Link>
      ) : (
        <span
          key={item.key}
          role="link"
          aria-disabled="true"
          className={`${ROW} font-medium text-muted opacity-40 cursor-not-allowed select-none`}
        >
          <Icon className="w-[17px] h-[17px] flex-shrink-0" aria-hidden="true" />
          {item.label}
          <span className="sr-only">(unavailable — open a shop first)</span>
        </span>
      );
    }
    return (
      <NavLink key={item.key} to={item.to} end={item.end} className={navLinkClass} onClick={onClose}>
        <Icon className="w-[17px] h-[17px] flex-shrink-0" aria-hidden="true" />
        {item.label}
      </NavLink>
    );
  };

  return (
    <aside
      {...(closedOnMobile ? { inert: true } : {})}
      aria-hidden={closedOnMobile ? true : undefined}
      className={`w-[236px] flex-shrink-0 flex flex-col bg-white border-r border-line min-h-screen
        fixed inset-y-0 left-0 z-40 transform transition-transform duration-200 overflow-y-auto
        md:static md:z-auto md:translate-x-0 md:sticky md:top-0 md:h-screen md:overflow-y-auto
        ${open ? 'translate-x-0 shadow-xl' : '-translate-x-full'}`}
    >
      {/* Logo */}
      <div className="flex h-[52px] flex-shrink-0 items-center gap-2 border-b border-line-soft px-5">
        <span className="text-sm font-bold text-accent">Superadmin</span>
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="ml-auto md:hidden rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav */}
      <nav aria-label="Main" className="flex flex-1 flex-col gap-3.5 px-2.5 py-3.5">
        <div className="flex flex-col gap-px">{sidebarTopItems.map(renderItem)}</div>
        {navGroups.map((group) => (
          <div key={group.key} className="flex flex-col gap-px">
            <div className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.07em] text-muted">{group.label}</div>
            {group.items.map(renderItem)}
          </div>
        ))}
        <div className="flex flex-col gap-px">{sidebarSettingsItems.map(renderItem)}</div>
      </nav>

      {/* Bottom: Account (read-only, shows who is signed in), then Sign out */}
      <div className="flex flex-shrink-0 flex-col gap-px border-t border-line-soft px-2.5 py-2.5">
        <div className={`${ROW} font-medium text-ink/80`} data-testid="sidebar-account">
          <UserCircle className="w-[17px] h-[17px] flex-shrink-0" aria-hidden="true" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span>Account</span>
            {account && <span className="truncate text-xs font-normal text-muted">{account.username}</span>}
          </span>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className={`${ROW} w-full text-left font-medium text-ink/80 transition-colors hover:bg-[#fdeceb] hover:text-[#b42318]`}
        >
          <LogOut className="w-[17px] h-[17px] flex-shrink-0" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
