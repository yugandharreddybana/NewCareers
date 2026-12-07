/**
 * Seeded local login (H2 / Flyway V110). Only for IS_DEV UI — never ship as a prod affordance.
 */
export const DEV_DEMO_ACCOUNT = {
  email: 'dev@careerops.ie',
  password: 'password',
} as const;
