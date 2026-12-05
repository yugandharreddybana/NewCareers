package com.careerops.dto;

public record PlanLimitErrorResponse(
        String error,
        String feature,
        String currentPlan,
        String upgradeUrl,
        String requiredPlan,
        String skillName) {

    public PlanLimitErrorResponse(String error, String feature, String currentPlan, String upgradeUrl) {
        this(error, feature, currentPlan, upgradeUrl, null, null);
    }
}
