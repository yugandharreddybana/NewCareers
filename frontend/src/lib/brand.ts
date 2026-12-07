/**
 * Landrole - single source of truth for product branding in the UI.
 */
export const BRAND_NAME = 'Landrole';

export const BRAND_TAGLINE = 'AI-powered career intelligence for Ireland';

export const SUPPORT_EMAIL = 'support@landrole.ai';

export const SALES_EMAIL = 'sales@landrole.ai';

/** Light mark for dark surfaces (nav chrome in dark mode). */
export const BRAND_LOGO = '/icons/landrole-logo.png';

/** Dark mark for light surfaces (login / signup / auth). */
export const BRAND_LOGO_LIGHT = '/icons/landrole-logo-light.png';

export const legalPaths = {
  privacy: '/privacy',
  terms: '/terms',
  help: '/help',
  accessibility: '/accessibility',
} as const;
