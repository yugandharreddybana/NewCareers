package com.careerops.model;

import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Product skill allowlists per subscription plan.
 * Retired / non-product skills (culture-fit, track, help) are never entitled.
 */
public final class PlanSkillEntitlements {

    private static final Set<String> FREE_SKILLS = Set.of(
            "evaluate",
            "tailor-resume",
            "cover-letter");

    private static final Set<String> PRO_SKILLS;

    private static final Set<String> ENTERPRISE_SKILLS;

    /** Product-facing skills with a defined min plan (excludes retired API leftovers). */
    private static final Set<String> PRODUCT_SKILLS;

    static {
        Set<String> pro = new LinkedHashSet<>(FREE_SKILLS);
        pro.add("research");
        pro.add("outreach");
        pro.add("apply");
        pro.add("skills-gap-plan");
        pro.add("prep-interview");
        pro.add("salary-negotiation");
        pro.add("compare");
        pro.add("triage");
        PRO_SKILLS = Collections.unmodifiableSet(pro);

        Set<String> enterprise = new LinkedHashSet<>(PRO_SKILLS);
        enterprise.add("linkedin-optimize");
        enterprise.add("scan");
        ENTERPRISE_SKILLS = Collections.unmodifiableSet(enterprise);
        PRODUCT_SKILLS = ENTERPRISE_SKILLS;
    }

    private PlanSkillEntitlements() {}

    public static Set<String> allowedSkills(SubscriptionPlan plan) {
        return switch (plan) {
            case FREE -> FREE_SKILLS;
            case PRO -> PRO_SKILLS;
            case ENTERPRISE -> ENTERPRISE_SKILLS;
        };
    }

    public static boolean isAllowed(SubscriptionPlan plan, String skillName) {
        if (skillName == null || skillName.isBlank()) {
            return false;
        }
        return allowedSkills(plan).contains(skillName);
    }

    /**
     * Minimum plan that includes this skill. Returns null for unknown/retired skills.
     */
    public static SubscriptionPlan minPlanFor(String skillName) {
        if (skillName == null || skillName.isBlank()) {
            return null;
        }
        if (FREE_SKILLS.contains(skillName)) {
            return SubscriptionPlan.FREE;
        }
        if (PRO_SKILLS.contains(skillName)) {
            return SubscriptionPlan.PRO;
        }
        if (ENTERPRISE_SKILLS.contains(skillName)) {
            return SubscriptionPlan.ENTERPRISE;
        }
        return null;
    }

    public static Set<String> productSkills() {
        return PRODUCT_SKILLS;
    }

    public static Set<String> excludedSkills(SubscriptionPlan plan) {
        Set<String> excluded = new LinkedHashSet<>(PRODUCT_SKILLS);
        excluded.removeAll(allowedSkills(plan));
        return Collections.unmodifiableSet(excluded);
    }
}
