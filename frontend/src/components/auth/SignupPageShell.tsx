/**
 * Split layout for signup - form on warm desk surface, pipeline preview aside.
 */
import { useEffect, type ReactNode } from 'react';
import { AuthIntelligencePanel } from '@/components/auth/AuthIntelligencePanel';

type Props = {
  children: ReactNode;
};

export function SignupPageShell({ children }: Props) {
  useEffect(() => {
    document.documentElement.classList.add('light');
    document.documentElement.classList.remove('dark');
    return () => {
      document.documentElement.classList.remove('light');
    };
  }, []);

  return (
    <div className="login-page min-h-screen w-full flex font-sans antialiased">
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12 sm:px-10 lg:px-16">
        <div className="w-full max-w-[400px]">{children}</div>
      </div>
      <AuthIntelligencePanel />
    </div>
  );
}
