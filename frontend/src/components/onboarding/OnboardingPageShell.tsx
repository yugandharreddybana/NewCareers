import type { ReactNode } from 'react';
import { OnboardingSidebar } from '@/components/onboarding/OnboardingSidebar';
import { useForceLightDocument } from '@/context/ThemeContext';

type Props = {
  children: ReactNode;
  activeStep: number;
  profileCompleteness: number;
  experienceYears: string;
  step0Submitted: boolean;
};

export function OnboardingPageShell({
  children,
  activeStep,
  profileCompleteness,
  experienceYears,
  step0Submitted,
}: Props) {
  useForceLightDocument();

  return (
    <main className="onboarding-shell">
      <OnboardingSidebar
        activeStep={activeStep}
        profileCompleteness={profileCompleteness}
        experienceYears={experienceYears}
        step0Submitted={step0Submitted}
      />
      <section className="onboarding-shell__content">{children}</section>
    </main>
  );
}
