import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useAuth } from '@/context/authCtx';
import { useTheme } from '@/context/ThemeContext';
import { BrandLogo } from '@/components/ui/BrandLogo';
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isDashboard = location.pathname === '/dashboard';
  const isSettings = location.pathname.startsWith('/account');

  const navLinkClass = (active: boolean) =>
    `text-[14px] leading-5 transition-colors whitespace-nowrap ${
      active ? 'text-primary font-medium' : 'text-on-surface-variant hover:text-on-surface'
    }`;

  const handleSignOut = useCallback(async () => {
    if (signingOut) return;
    setSigningOut(true);
    setMenuOpen(false);
    try {
      await signOut();
    } catch {
      /* session cleared in finally */
    }
    navigate('/login', { replace: true });
    setSigningOut(false);
  }, [signOut, navigate, signingOut]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const isDark = resolvedTheme === 'dark';

  return (
    <nav className="w-full sticky top-0 z-50 bg-background border-b border-outline-variant">
      <div className="flex items-center h-14 app-shell gap-2 sm:gap-4">
        <BrandLogo to="/dashboard" className="h-8 w-auto" />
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
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen(v => !v)}
              className="h-8 w-8 rounded-lg bg-surface-container-high overflow-hidden border border-outline-variant flex items-center justify-center text-on-surface font-label-sm text-label-sm hover:bg-surface-container-highest transition-colors"
              aria-label="Account menu"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
            >
              {firstName(user?.name)}
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-44 rounded-lg border border-outline-variant bg-surface-container-lowest shadow-lg py-1 z-50"
              >
                <Link
                  role="menuitem"
                  to="/account/profile"
                  className="block px-3 py-2 text-sm text-on-surface hover:bg-surface-container-high"
                  onClick={() => setMenuOpen(false)}
                >
                  Profile
                </Link>
                <Link
                  role="menuitem"
                  to="/account"
                  className="block px-3 py-2 text-sm text-on-surface hover:bg-surface-container-high"
                  onClick={() => setMenuOpen(false)}
                >
                  Settings
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                  className="w-full text-left px-3 py-2 text-sm text-error hover:bg-surface-container-high disabled:opacity-50"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
