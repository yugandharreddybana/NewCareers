/**
 * Split layout for signup - form on warm desk surface, pipeline preview aside.
 */
import type { ReactNode } from 'react';
import { AuthIntelligencePanel } from '@/components/auth/AuthIntelligencePanel';
import { useForceLightDocument } from '@/context/ThemeContext';
import '@/styles/login-page.css';

type Props = {
  children: ReactNode;
};

export function SignupPageShell({ children }: Props) {
  useForceLightDocument();

  return (
    <div className="login-page min-h-screen w-full flex font-sans antialiased">
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12 sm:px-10 lg:px-16">
        <div className="w-full max-w-[400px]">{children}</div>
      </div>
      <AuthIntelligencePanel />
    </div>
  );
}
