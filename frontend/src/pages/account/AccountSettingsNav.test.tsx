import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AccountSettingsNav } from './AccountSettingsNav';

function renderNav(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AccountSettingsNav />
    </MemoryRouter>,
  );
}

describe('AccountSettingsNav', () => {
  it('renders horizontal tabs for all account settings routes', () => {
    renderNav('/account/profile');
    expect(screen.getByRole('heading', { name: 'Account Settings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Profile/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Security/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Notifications/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Billing$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Danger Zone/i })).toBeInTheDocument();
  });

  it('marks Profile active for nested import route', () => {
    renderNav('/account/profile/import');
    expect(screen.getByRole('link', { name: /Profile/i })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /Security/i })).not.toHaveAttribute('aria-current');
  });

  it('marks Danger Zone active on its route', () => {
    renderNav('/account/danger-zone');
    expect(screen.getByRole('link', { name: /Danger Zone/i })).toHaveAttribute('aria-current', 'page');
  });
});
