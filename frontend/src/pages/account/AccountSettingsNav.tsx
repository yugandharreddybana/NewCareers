import { NavLink, useLocation } from 'react-router-dom';

type NavItem = {
  to: string;
  label: string;
  icon: string;
  filled?: boolean;
  preload: () => Promise<unknown>;
};

const NAV_ITEMS: NavItem[] = [
  { to: '/account/profile', label: 'Profile', icon: 'person', preload: () => import('./AccountProfilePage') },
  { to: '/account/security', label: 'Security', icon: 'lock', preload: () => import('./AccountSecurityPage') },
  { to: '/account/notifications', label: 'Notifications', icon: 'notifications', preload: () => import('./AccountNotificationsPage') },
  { to: '/account/billing', label: 'Subscription & Billing', icon: 'credit_card', filled: true, preload: () => import('./AccountBillingPage') },
];

function isActive(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function AccountSettingsNav({
  onNavigate,
  showClose = false,
}: {
  onNavigate?: () => void;
  showClose?: boolean;
}) {
  const { pathname } = useLocation();
  const dangerActive = isActive(pathname, '/account/danger-zone');

  return (
    <aside className="account-settings-nav w-full md:w-64 shrink-0 flex flex-col gap-stack-sm py-2 md:py-4">
      <div className="flex items-center justify-between gap-3 px-3 mb-stack-sm mt-1">
        <h2 className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
          Account Settings
        </h2>
        {showClose && (
          <button
            type="button"
            onClick={onNavigate}
            className="inline-flex items-center justify-center w-9 h-9 rounded text-on-surface hover:bg-surface-container"
            aria-label="Close settings menu"
          >
            <span className="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        )}
      </div>

      {NAV_ITEMS.map(item => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          onMouseEnter={() => void item.preload()}
          onFocus={() => void item.preload()}
          className={({ isActive: active }) =>
            active
              ? 'flex items-center gap-stack-md px-3 py-2 rounded bg-primary-container text-on-primary-container font-label-md text-label-md'
              : 'flex items-center gap-stack-md px-3 py-2 rounded text-on-surface hover:bg-surface-container transition-colors group'
          }
        >
          {({ isActive: active }) => (
            <>
              <span
                className={`material-symbols-outlined ${active ? 'text-primary' : 'text-outline group-hover:text-primary transition-colors'}`}
                style={active && item.filled ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
            </>
          )}
        </NavLink>
      ))}

      <div className="h-px bg-outline-variant my-stack-sm" />

      <NavLink
        to="/account/danger-zone"
        onClick={onNavigate}
        onMouseEnter={() => void import('./AccountDangerZonePage')}
        onFocus={() => void import('./AccountDangerZonePage')}
        className={
          dangerActive
            ? 'flex items-center gap-stack-md px-3 py-2 rounded bg-error-container text-on-error-container font-label-md text-label-md'
            : 'flex items-center gap-stack-md px-3 py-2 rounded text-error hover:bg-error-container hover:text-on-error-container transition-colors group'
        }
        aria-current={dangerActive ? 'page' : undefined}
      >
        <span className="material-symbols-outlined" aria-hidden="true">warning</span>
        <span className="font-label-md text-label-md">Danger Zone</span>
      </NavLink>
    </aside>
  );
}
