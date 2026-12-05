package com.careerops.exception;

import com.careerops.model.SubscriptionPlan;

public class PlanLimitExceededException extends RuntimeException {

    private final String feature;
    private final SubscriptionPlan plan;
    private final String upgradeUrl;
    private final SubscriptionPlan requiredPlan;
    private final String skillName;

    public PlanLimitExceededException(String feature, SubscriptionPlan plan, String upgradeUrl) {
        this(feature, plan, upgradeUrl, null, null);
    }

    public PlanLimitExceededException(
            String feature,
            SubscriptionPlan plan,
            String upgradeUrl,
            SubscriptionPlan requiredPlan,
            String skillName) {
        super("Plan limit exceeded for feature: " + feature);
        this.feature = feature;
        this.plan = plan;
        this.upgradeUrl = upgradeUrl;
        this.requiredPlan = requiredPlan;
        this.skillName = skillName;
    }

    public static PlanLimitExceededException of(String feature, SubscriptionPlan plan) {
        return new PlanLimitExceededException(feature, plan, "/pricing");
    }

    public static PlanLimitExceededException skillEntitlement(
            String skillName,
            SubscriptionPlan currentPlan,
            SubscriptionPlan requiredPlan) {
        return new PlanLimitExceededException(
                "skill_entitlement",
                currentPlan,
                "/pricing",
                requiredPlan,
                skillName);
    }

    public String getFeature() {
        return feature;
    }

    public SubscriptionPlan getPlan() {
        return plan;
    }

    public String getUpgradeUrl() {
        return upgradeUrl;
    }

    public SubscriptionPlan getRequiredPlan() {
        return requiredPlan;
    }

    public String getSkillName() {
        return skillName;
    }
}
