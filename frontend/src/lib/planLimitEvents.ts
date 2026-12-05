export interface PlanLimitPayload {
  feature: string;
  currentPlan: string;
  upgradeUrl: string;
  requiredPlan?: string | null;
  skillName?: string | null;
}

type PlanLimitListener = (payload: PlanLimitPayload) => void;

const listeners = new Set<PlanLimitListener>();

export function parsePlanLimitResponse(body: Record<string, unknown>): PlanLimitPayload | null {
  const feature = body.feature;
  if (typeof feature !== 'string' || !feature) return null;
  return {
    feature,
    currentPlan: typeof body.currentPlan === 'string' ? body.currentPlan : 'FREE',
    upgradeUrl: typeof body.upgradeUrl === 'string' ? body.upgradeUrl : '/pricing',
    requiredPlan: typeof body.requiredPlan === 'string' ? body.requiredPlan : null,
    skillName: typeof body.skillName === 'string' ? body.skillName : null,
  };
}

export function isSkillEntitlementLimit(feature: string | null | undefined): boolean {
  return feature === 'skill_entitlement' || (typeof feature === 'string' && feature.startsWith('skill:'));
}

export function emitPlanLimitExceeded(payload: PlanLimitPayload): void {
  listeners.forEach((listener) => listener(payload));
}

export function subscribePlanLimitExceeded(listener: PlanLimitListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
