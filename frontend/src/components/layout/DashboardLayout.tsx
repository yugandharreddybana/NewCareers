import { Outlet } from 'react-router-dom';
import { DashboardTopNav } from '@/components/dashboard/DashboardTopNav';
import { DEV_BYPASS, IS_DEV } from '@/lib/env';

export function DashboardLayout() {
  const showDevBanner = IS_DEV && DEV_BYPASS;

  return (
    <div
      className={`min-h-screen flex flex-col bg-background overflow-x-hidden ${showDevBanner ? 'pb-12' : ''}`}
    >
      <DashboardTopNav />
      <div className="flex-1 flex flex-col min-h-0 min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
