import { describe, expect, it } from 'vitest';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';

function Shell() {
  return (
    <div>
      <div>settings-shell</div>
      <Outlet />
    </div>
  );
}

describe('profile import route', () => {
  it('nested profile/import renders the import page', async () => {
    const router = createMemoryRouter(
      [
        {
          path: '/account',
          element: <Shell />,
          children: [
            {
              path: 'profile',
              children: [
                { index: true, element: <div>profile-editor</div> },
                { path: 'import', element: <div>import-resume-page</div> },
              ],
            },
          ],
        },
        { path: '*', element: <div>not-found-404</div> },
      ],
      {
        initialEntries: ['/account/profile/import'],
        future: { v7_relativeSplatPath: true, v7_startTransition: true },
      },
    );

    render(<RouterProvider router={router} />);

    await waitFor(() => {
      expect(screen.getByText('import-resume-page')).toBeInTheDocument();
    });
    expect(screen.queryByText('not-found-404')).toBeNull();
  });
});
