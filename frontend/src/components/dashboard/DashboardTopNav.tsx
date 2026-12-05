import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useAuth } from '@/context/authCtx';
import { useTheme } from '@/context/ThemeContext';
import NotificationBell from '@/components/notifications/NotificationBell';
import { NavUsagePills } from '@/components/dashboard/NavUsagePills';
import { NavJobLimitNotice } from '@/components/dashboard/NavJobLimitNotice';

function firstName(full?: string | null): string {
  if (!full?.trim()) return 'U';
  return full.trim().split(/\s+/)[0]?.charAt(0).toUpperCase() ?? 'U';
}

export function DashboardTopNav() {
  const { user, signOut } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [signingOut, setSigningOut] = useState(false);

  const isDashboard = location.pathname === '/dashboard';
  const isSettings = location.pathname.startsWith('/account');

  const navLinkClass = (active: boolean) =>
    `text-[14px] leading-5 transition-colors whitespace-nowrap ${
      active ? 'text-primary font-medium' : 'text-on-surface-variant hover:text-on-surface'
    }`;

  const handleSignOut = useCallback(async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      /* session cleared in finally */
    }
    navigate('/login', { replace: true });
    setSigningOut(false);
  }, [signOut, navigate, signingOut]);

  const isDark = resolvedTheme === 'dark';

  return (
    <nav className="w-full sticky top-0 z-50 bg-background border-b border-outline-variant">
      <div className="flex items-center h-14 app-shell gap-2 sm:gap-4">
        <Link
          to="/dashboard"
          className="text-[16px] leading-5 font-medium text-on-surface shrink-0"
        >
          NewCareers
        </Link>
        <div className="flex flex-1 justify-center items-center gap-4 sm:gap-6 min-w-0">
          <Link
            id="nav-dashboard"
            to="/dashboard"
            className={navLinkClass(isDashboard)}
          >
            Dashboard
          </Link>
          <Link
            id="nav-jobs"
            to="/jobs"
            className={navLinkClass(location.pathname.startsWith('/jobs') || location.pathname.startsWith('/kanban'))}
          >
            Jobs
          </Link>
        </div>
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <NavUsagePills />
          <NavJobLimitNotice />
          <NotificationBell />
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
          >
            {isDark ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
          </button>
          <Link
            id="nav-account"
            to="/account"
            className={`p-2 rounded-lg transition-colors ${isSettings ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'}`}
            aria-label="Settings"
            aria-current={isSettings ? 'page' : undefined}
          >
            <span className="material-symbols-outlined text-[20px]">settings</span>
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className="p-2 rounded-lg text-on-surface-variant hover:text-error hover:bg-surface-container-high transition-colors disabled:opacity-50"
            aria-label="Sign out"
            title="Sign out"
          >
            <span className="material-symbols-outlined text-[20px]">logout</span>
          </button>
          <span
            className="h-8 w-8 rounded-lg bg-surface-container-high overflow-hidden border border-outline-variant flex items-center justify-center text-on-surface font-label-sm text-label-sm cursor-default select-none"
            aria-hidden
          >
            {firstName(user?.name)}
          </span>
        </div>
      </div>
    </nav>
  );
}
