import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/authCtx';
import { BrandLogo } from '@/components/ui/BrandLogo';

export type MarketingActiveLink = 'home' | 'pricing' | 'features' | 'blog';

interface MarketingNavProps {
  activeLink?: MarketingActiveLink;
}

const linkBase =
  'font-body-md text-[14px] leading-5 text-[var(--home-secondary,#5e554a)] hover:text-[var(--home-ink,#1f1b16)] transition-colors duration-150 px-3 py-2 rounded-lg';

const linkActive =
  'font-body-md text-[14px] leading-5 text-[var(--home-ink,#1f1b16)] font-medium border-b-2 border-[var(--home-accent,#00685f)] pb-1';

export const MarketingNav: React.FC<MarketingNavProps> = ({ activeLink }) => {
  const { user, signOut, loading } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMobile = () => setMobileMenuOpen(false);

  const navItems: Array<{
    key: MarketingActiveLink | 'howItWorks';
    label: string;
    to?: string;
    href?: string;
  }> = [
    { key: 'features', label: 'Features', to: '/#features' },
    { key: 'pricing', label: 'Pricing', to: '/billing' },
    { key: 'howItWorks', label: 'How It Works', to: '/#features' },
    { key: 'blog', label: 'Blog', to: '/help' },
  ];

  const linkClass = (key: string) =>
    activeLink === key ? linkActive : linkBase;

  const appEntryHref = user?.onboarded ? '/dashboard' : '/onboarding';
  const appEntryLabel = user?.onboarded ? 'Dashboard' : 'Continue setup';

  const authActions = loading ? (
    <span className="hidden md:inline text-[14px] text-[var(--home-muted,#7b7266)] px-4 py-2">…</span>
  ) : user ? (
    <>
      <Link
        className="hidden md:inline-flex items-center h-9 text-[14px] font-medium text-[var(--home-ink,#1f1b16)] hover:bg-[var(--home-raised,#efe9df)] transition-colors duration-150 px-4 rounded-lg border border-[color:var(--home-hairline,rgba(31,27,22,0.08))]"
        to={appEntryHref}
      >
        {appEntryLabel}
      </Link>
      <button
        type="button"
        className="hidden md:inline-flex text-[14px] text-[var(--home-secondary,#5e554a)] hover:text-[var(--home-ink,#1f1b16)] transition-colors duration-150 px-3 py-2"
        onClick={() => void signOut()}
      >
        Log out
      </button>
    </>
  ) : (
    <>
      <Link
        className="hidden sm:inline-flex items-center h-9 text-[14px] font-medium text-[var(--home-ink,#1f1b16)] hover:bg-[var(--home-raised,#efe9df)] transition-colors duration-150 px-3 rounded-lg"
        to="/login"
      >
        Log in
      </Link>
      <Link
        className="inline-flex items-center h-9 text-[14px] font-medium bg-[var(--home-accent,#00685f)] text-white px-3 sm:px-4 rounded-lg transition-colors duration-150 hover:bg-[var(--home-accent-ink,#005049)]"
        to="/get-started"
      >
        Start free
      </Link>
    </>
  );

  return (
    <div className="fixed top-[var(--status-banner-height,0px)] w-full z-50 flex flex-col bg-[color:var(--home-bg,#f7f4ee)]/90 backdrop-blur-md border-b border-[color:var(--home-hairline,rgba(31,27,22,0.08))] transition-[top] duration-200">
      <nav className="flex justify-between items-center gap-2 px-4 sm:px-6 md:px-12 h-16 max-w-container-max mx-auto w-full min-w-0">
        <BrandLogo className="h-7 sm:h-8 w-auto max-w-[7.5rem] sm:max-w-[10rem] md:max-w-none overflow-hidden" variant="dark" />

        <div className="hidden md:flex gap-gutter items-center">
          {navItems.map((item) =>
            item.to ? (
              <Link
                key={item.label}
                className={linkClass(item.key === 'howItWorks' ? 'features' : item.key)}
                to={item.to}
              >
                {item.label}
              </Link>
            ) : (
              <a key={item.label} className={linkClass(item.key)} href={item.href}>
                {item.label}
              </a>
            ),
          )}
        </div>

        <div className="flex items-center gap-stack-md">
          {authActions}
          <button
            type="button"
            className="md:hidden text-[var(--home-ink,#1f1b16)] p-2 rounded-lg hover:bg-[var(--home-raised,#efe9df)] transition-colors"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            <span className="material-symbols-outlined">{mobileMenuOpen ? 'close' : 'menu'}</span>
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <div className="md:hidden w-full border-t border-[color:var(--home-hairline,rgba(31,27,22,0.08))] bg-[color:var(--home-bg,#f7f4ee)] py-4 px-6">
          <div className="max-w-container-max mx-auto flex flex-col gap-3">
            {navItems.map((item) =>
              item.to ? (
                <Link
                  key={item.label}
                  className="text-[14px] text-[var(--home-secondary,#5e554a)] hover:text-[var(--home-ink,#1f1b16)] transition-colors"
                  to={item.to}
                  onClick={closeMobile}
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.label}
                  className="text-[14px] text-[var(--home-secondary,#5e554a)] hover:text-[var(--home-ink,#1f1b16)] transition-colors"
                  href={item.href}
                  onClick={closeMobile}
                >
                  {item.label}
                </a>
              ),
            )}
            <hr className="border-[color:var(--home-hairline,rgba(31,27,22,0.08))]" />
            {loading ? null : user ? (
              <>
                <Link
                  className="text-[14px] text-[var(--home-secondary,#5e554a)] hover:text-[var(--home-ink,#1f1b16)] transition-colors"
                  to={appEntryHref}
                  onClick={closeMobile}
                >
                  {appEntryLabel}
                </Link>
                <button
                  type="button"
                  className="text-[14px] text-left text-[var(--home-secondary,#5e554a)] hover:text-[var(--home-ink,#1f1b16)] transition-colors"
                  onClick={() => {
                    closeMobile();
                    void signOut();
                  }}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  className="sm:hidden text-[14px] text-[var(--home-secondary,#5e554a)] hover:text-[var(--home-ink,#1f1b16)] transition-colors"
                  to="/login"
                  onClick={closeMobile}
                >
                  Log in
                </Link>
                <Link
                  className="sm:hidden text-[14px] font-medium text-[var(--home-accent,#00685f)]"
                  to="/get-started"
                  onClick={closeMobile}
                >
                  Start free
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
