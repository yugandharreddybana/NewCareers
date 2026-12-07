/**
 * Shared layout for login, signup, and password-reset pages.
 */
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useForceLightDocument } from '@/context/ThemeContext';

type Props = {
  children: ReactNode;
  footer?: ReactNode;
};

export function AuthPageShell({ children, footer }: Props) {
  useForceLightDocument();

  return (
    <div className="bg-surface-container-low min-h-screen flex flex-col antialiased text-on-surface w-full">
      <header className="flex items-center justify-center px-6 py-5 md:px-10">
        <BrandLogo className="h-9 w-auto" variant="light" />
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-margin-mobile md:p-margin-desktop pb-12">
        <div className="w-full max-w-[440px]">{children}</div>
        {footer && <div className="w-full max-w-[440px] mt-6">{footer}</div>}
      </main>
    </div>
  );
}
