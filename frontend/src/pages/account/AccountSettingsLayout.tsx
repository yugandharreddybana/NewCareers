import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { PageMeta } from '@/components/PageMeta';
import { AppLoader } from '@/components/ui/AppLoader';
import { AccountSettingsNav } from './AccountSettingsNav';
import '@/styles/account-settings.css';

const NARROW_NAV = '(max-width: 767px)';

/** Warm sibling settings chunks so URL changes do not linger on the previous panel. */
function preloadAccountPages() {
  void import('./AccountProfilePage');
  void import('./profile/ProfileImportPage');
  void import('./AccountSecurityPage');
  void import('./AccountNotificationsPage');
  void import('./AccountBillingPage');
  void import('./AccountDangerZonePage');
}

export default function AccountSettingsLayout() {
  const { pathname } = useLocation();
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW_NAV).matches);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(NARROW_NAV);
    const onChange = () => {
      setNarrow(media.matches);
      if (!media.matches) setNavOpen(false);
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    preloadAccountPages();
  }, []);

  const closeNav = () => setNavOpen(false);

  return (
    <div className="account-settings-page settings-page bg-background font-body-md text-on-background flex-1 min-h-0 flex flex-col overflow-hidden">
      <PageMeta title="Settings | Landrole" />
      <div className="account-settings-shell flex-1 min-h-0 app-shell w-full gap-stack-xl pt-4 md:pt-6">
        {narrow && (
          <button
            type="button"
            className="account-settings-nav-toggle"
            aria-expanded={navOpen}
            onClick={() => setNavOpen(open => !open)}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {navOpen ? 'close' : 'menu'}
            </span>
            {navOpen ? 'Close menu' : 'Settings menu'}
          </button>
        )}
        {(!narrow || navOpen) && (
          <AccountSettingsNav showClose={narrow} onNavigate={closeNav} />
        )}
        <div className="account-settings-content py-6 md:py-10">
          <Suspense fallback={<AppLoader layout="block" label="Loading settings…" />}>
            <Outlet key={pathname} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
