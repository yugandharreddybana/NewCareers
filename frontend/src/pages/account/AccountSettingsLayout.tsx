import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { PageMeta } from '@/components/PageMeta';
import { AppLoader } from '@/components/ui/AppLoader';
import { AccountSettingsNav } from './AccountSettingsNav';
import '@/styles/account-settings.css';

/** Warm sibling settings chunks so URL changes do not linger on the previous panel. */
function preloadAccountPages() {
  void import('./AccountProfilePage');
  void import('./profile/ProfileImportPage');
  void import('./AccountSecurityPage');
  void import('./AccountBillingPage');
  void import('./AccountDangerZonePage');
}

export default function AccountSettingsLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    preloadAccountPages();
  }, []);

  return (
    <div className="account-settings-page settings-page bg-background font-body-md text-on-background flex-1 min-h-0 flex flex-col overflow-hidden">
      <PageMeta title="Settings | Landrole" />
      <div className="account-settings-shell flex-1 min-h-0 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 md:pt-6">
        <AccountSettingsNav />
        <div className="account-settings-content py-6">
          <Suspense fallback={<AppLoader layout="block" label="Loading settings…" />}>
            <Outlet key={pathname} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
