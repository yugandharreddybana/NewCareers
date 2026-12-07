/**
 * BrandLogo - the product brand mark used as the app logo everywhere chrome
 * appears (top nav, marketing nav, auth pages, login/signup headers).
 *
 * The anchor keeps its accessible name (BRAND_NAME) so the link is announced
 * by brand name; the image itself is decorative (alt="").
 */
import { Link } from 'react-router-dom';
import { BRAND_NAME, BRAND_LOGO, BRAND_LOGO_LIGHT } from '@/lib/brand';
import { useTheme } from '@/context/ThemeContext';
import '@/components/ui/brand-logo.css';

interface BrandLogoProps {
  to?: string;
  /**
   * Surface behind the logo. Omit to follow the active theme.
   *  - 'dark'  – light mark (for dark surfaces)
   *  - 'light' – dark mark (for light surfaces: login / signup / auth)
   */
  variant?: 'dark' | 'light';
  className?: string;
}

export function BrandLogo({ to = '/', variant, className }: BrandLogoProps = {}) {
  const { resolvedTheme } = useTheme();
  // Follow theme unless the caller pinned a surface (auth shells stay light).
  const surface = variant ?? (resolvedTheme === 'light' ? 'light' : 'dark');
  const src = surface === 'light' ? BRAND_LOGO_LIGHT : BRAND_LOGO;

  return (
    <Link
      to={to}
      aria-label={BRAND_NAME}
      className={['flex items-center shrink-0', className ?? 'h-8'].filter(Boolean).join(' ')}
    >
      <img
        src={src}
        alt=""
        decoding="async"
        className="brand-logo-mark block"
      />
    </Link>
  );
}
