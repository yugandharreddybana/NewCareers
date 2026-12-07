import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { PageMeta } from '@/components/PageMeta';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useTheme } from '@/context/ThemeContext';
import { BRAND_NAME, legalPaths } from '@/lib/brand';

export function LegalPageShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <div className="min-h-screen bg-background text-on-surface antialiased">
      <PageMeta title={`${title} - ${BRAND_NAME}`} />
      <header className="border-b border-outline-variant bg-surface-container-lowest">
        <div className="max-w-3xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
          <BrandLogo className="h-8 w-auto" />
          <div className="flex items-center gap-3 sm:gap-4">
            <nav className="flex gap-3 sm:gap-4 text-sm text-on-surface-variant">
              <Link to={legalPaths.privacy} className="hover:text-primary">Privacy</Link>
              <Link to={legalPaths.terms} className="hover:text-primary">Terms</Link>
              <Link to={legalPaths.help} className="hover:text-primary">Help</Link>
              <Link to={legalPaths.accessibility} className="hover:text-primary">Accessibility</Link>
            </nav>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors shrink-0"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Light mode' : 'Dark mode'}
            >
              {isDark ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-6 py-10 prose prose-slate dark:prose-invert">
        <h1 className="font-headline-lg text-headline-lg mb-6 text-on-surface">{title}</h1>
        <div className="font-body-md text-body-md space-y-4 text-on-surface-variant leading-relaxed">
          {children}
        </div>
      </main>
    </div>
  );
}
