import { NavLink, useLocation } from 'react-router-dom';

type NavItem = {
  to: string;
  label: string;
  icon: string;
  filled?: boolean;
  danger?: boolean;
  preload: () => Promise<unknown>;
};

const NAV_ITEMS: NavItem[] = [
  { to: '/account/profile', label: 'Profile', icon: 'person', preload: () => import('./AccountProfilePage') },
  { to: '/account/security', label: 'Security', icon: 'lock', preload: () => import('./AccountSecurityPage') },
  {
    to: '/account/billing',
    label: 'Billing',
    icon: 'credit_card',
    filled: true,
    preload: () => import('./AccountBillingPage'),
  },
  {
    to: '/account/danger-zone',
    label: 'Danger Zone',
    icon: 'warning',
    danger: true,
    preload: () => import('./AccountDangerZonePage'),
  },
];

function pathMatches(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}

function tabClassName(active: boolean, danger?: boolean): string {
  const base =
    'account-settings-tab inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors';

  if (danger) {
    return active
      ? `${base} border-error text-error`
      : `${base} border-transparent text-error/80 hover:text-error hover:bg-error-container/40`;
  }

  return active
    ? `${base} border-primary text-primary`
    : `${base} border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/60`;
}

export function AccountSettingsNav() {
  const { pathname } = useLocation();

  return (
    <div className="account-settings-nav w-full shrink-0 overflow-visible">
      <h2 className="text-xl font-semibold tracking-tight text-on-surface mb-3">Account Settings</h2>
      <nav
        aria-label="Account settings sections"
        className="account-settings-tabs flex flex-wrap items-center justify-center gap-2 overflow-x-visible overflow-y-hidden border-b border-outline-variant"
      >
        {NAV_ITEMS.map(item => {
          const active = pathMatches(pathname, item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onMouseEnter={() => void item.preload()}
              onFocus={() => void item.preload()}
              className={tabClassName(active, item.danger)}
              aria-current={active ? 'page' : undefined}
            >
              <span
                className="material-symbols-outlined text-[20px] shrink-0"
                style={active && item.filled ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
