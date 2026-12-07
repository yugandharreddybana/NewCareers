export interface TourStep {
  targetId: string;
  title: string;
  body: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

/** Post-signup tour on /dashboard - where to find what after onboarding. */
export const HOME_APP_TOUR_STEPS: TourStep[] = [
  {
    targetId: 'tour-home-intro',
    title: 'Quick tour: where to find what',
    body: 'Your profile is ready. In under a minute we’ll show you where matches, your job board, settings, and progress live.',
    placement: 'bottom',
  },
  {
    targetId: 'top-matches',
    title: 'Top matches live here',
    body: 'Roles that fit your profile show up on the Dashboard first. Open a card to review fit, tailor your CV, or start an application.',
    placement: 'bottom',
  },
  {
    targetId: 'nav-jobs',
    title: 'Jobs board',
    body: 'Your full pipeline is under Jobs — saved, applied, interview, and offer stages in one board. Move roles as you progress.',
    placement: 'bottom',
  },
  {
    targetId: 'nav-dashboard',
    title: 'Dashboard home',
    body: 'Return here anytime for today’s matches, permit signals, and a weekly snapshot of your search.',
    placement: 'bottom',
  },
  {
    targetId: 'nav-account',
    title: 'Profile & settings',
    body: 'Update your CV, target roles, location, match threshold, notifications, and billing from the settings gear.',
    placement: 'left',
  },
  {
    targetId: 'dashboard-analytics',
    title: 'Weekly progress',
    body: 'Applications, interviews, and match quality at a glance. Open Full analytics when you want deeper trends.',
    placement: 'top',
  },
];

export const HOME_TOUR_STORAGE_KEY = 'Landrole_home_tour_done';
