import { describe, expect, it, vi, beforeEach } from 'vitest';
import { Suspense, lazy, type ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Outlet, RouterProvider, createMemoryRouter, useLocation } from 'react-router-dom';
import { ProfileEditor } from './ProfileEditor';
import ProfileImportPage from './ProfileImportPage';
import { emptyProfileData } from '../../../types/profileData';

const { getEditor, saveEditor } = vi.hoisted(() => ({
  getEditor: vi.fn(),
  saveEditor: vi.fn(),
}));

vi.mock('../../../services/api', () => ({
  profileApi: { getEditor, saveEditor },
}));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

const LazyProfile = lazy(() => Promise.resolve({ default: ProfileEditor }));
const LazyImport = lazy(() => Promise.resolve({ default: ProfileImportPage }));

function RouteWithBoundary({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div>loading-route</div>}>{children}</Suspense>;
}

function SettingsLayout() {
  const { pathname } = useLocation();
  return (
    <div>
      <div>settings-shell</div>
      <Suspense fallback={<div>loading-outlet</div>}>
        <Outlet key={pathname} />
      </Suspense>
    </div>
  );
}

describe('profile -> import navigation', () => {
  beforeEach(() => {
    getEditor.mockReset();
    saveEditor.mockReset();
    saveEditor.mockResolvedValue({ data: emptyProfileData(), sectionOrder: [] });
    getEditor.mockResolvedValue({
      data: emptyProfileData(),
      sectionOrder: ['basics', 'summary', 'skills', 'experience'],
      version: 1,
    });
  });

  it('navigates from profile editor to import page without hook errors', async () => {
    const router = createMemoryRouter(
      [
        {
          path: '/account',
          element: (
            <RouteWithBoundary>
              <SettingsLayout />
            </RouteWithBoundary>
          ),
          children: [
            {
              path: 'profile',
              children: [
                {
                  index: true,
                  element: (
                    <RouteWithBoundary>
                      <LazyProfile />
                    </RouteWithBoundary>
                  ),
                },
                {
                  path: 'import',
                  element: (
                    <RouteWithBoundary>
                      <LazyImport />
                    </RouteWithBoundary>
                  ),
                },
              ],
            },
          ],
        },
      ],
      {
        initialEntries: ['/account/profile'],
        future: { v7_relativeSplatPath: true },
      },
    );

    render(<RouterProvider router={router} future={{ v7_startTransition: true }} />);

    await waitFor(() => expect(screen.getByText('Your profile')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Import from Resume'));
    await waitFor(() => expect(screen.getByText('Read my resume →')).toBeInTheDocument());
  });
});
