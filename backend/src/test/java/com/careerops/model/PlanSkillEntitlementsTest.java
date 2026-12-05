package com.careerops.model;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PlanSkillEntitlementsTest {

    @Test
    void freeAllowsCoreApplyPackOnly() {
        assertTrue(PlanSkillEntitlements.isAllowed(SubscriptionPlan.FREE, "evaluate"));
        assertTrue(PlanSkillEntitlements.isAllowed(SubscriptionPlan.FREE, "tailor-resume"));
        assertTrue(PlanSkillEntitlements.isAllowed(SubscriptionPlan.FREE, "cover-letter"));
        assertFalse(PlanSkillEntitlements.isAllowed(SubscriptionPlan.FREE, "prep-interview"));
        assertFalse(PlanSkillEntitlements.isAllowed(SubscriptionPlan.FREE, "compare"));
        assertFalse(PlanSkillEntitlements.isAllowed(SubscriptionPlan.FREE, "scan"));
    }

    @Test
    void proIncludesInterviewAndPipelineButNotEliteExclusives() {
        assertTrue(PlanSkillEntitlements.isAllowed(SubscriptionPlan.PRO, "prep-interview"));
        assertTrue(PlanSkillEntitlements.isAllowed(SubscriptionPlan.PRO, "salary-negotiation"));
        assertTrue(PlanSkillEntitlements.isAllowed(SubscriptionPlan.PRO, "triage"));
        assertFalse(PlanSkillEntitlements.isAllowed(SubscriptionPlan.PRO, "linkedin-optimize"));
        assertFalse(PlanSkillEntitlements.isAllowed(SubscriptionPlan.PRO, "scan"));
    }

    @Test
    void enterpriseIncludesAllProductSkills() {
        for (String skill : PlanSkillEntitlements.productSkills()) {
            assertTrue(PlanSkillEntitlements.isAllowed(SubscriptionPlan.ENTERPRISE, skill));
        }
        assertEquals(13, PlanSkillEntitlements.productSkills().size());
    }

    @Test
    void retiredSkillsAreNeverEntitled() {
        assertFalse(PlanSkillEntitlements.isAllowed(SubscriptionPlan.ENTERPRISE, "culture-fit"));
        assertFalse(PlanSkillEntitlements.isAllowed(SubscriptionPlan.ENTERPRISE, "track"));
        assertFalse(PlanSkillEntitlements.isAllowed(SubscriptionPlan.ENTERPRISE, "help"));
        assertNull(PlanSkillEntitlements.minPlanFor("culture-fit"));
    }

    @Test
    void minPlanForMatchesMatrix() {
        assertEquals(SubscriptionPlan.FREE, PlanSkillEntitlements.minPlanFor("cover-letter"));
        assertEquals(SubscriptionPlan.PRO, PlanSkillEntitlements.minPlanFor("prep-interview"));
        assertEquals(SubscriptionPlan.ENTERPRISE, PlanSkillEntitlements.minPlanFor("scan"));
    }

    @Test
    void excludedSkillsAreHigherTierOnly() {
        assertTrue(PlanSkillEntitlements.excludedSkills(SubscriptionPlan.FREE).contains("prep-interview"));
        assertTrue(PlanSkillEntitlements.excludedSkills(SubscriptionPlan.PRO).contains("scan"));
        assertTrue(PlanSkillEntitlements.excludedSkills(SubscriptionPlan.ENTERPRISE).isEmpty());
    }
}
