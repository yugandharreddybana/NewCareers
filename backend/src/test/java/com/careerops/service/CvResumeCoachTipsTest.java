package com.careerops.service;

import com.careerops.model.Job;
import com.careerops.model.UserProfile;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CvResumeCoachTipsTest {

    @Test
    void tipsAreStructuredActionableAndDashFree() {
        Job job = new Job();
        job.setTitle("Senior Backend Engineer");
        job.setCompany("Acme");
        job.setDescription("Required: Kafka, Java, PostgreSQL. Build event-driven services.");

        UserProfile profile = new UserProfile();

        List<String> tips = CvResumeCoachTips.build(
            job,
            profile,
            List.of("Java"),
            List.of("Kafka", "PostgreSQL"),
            68,
            job.getDescription()
        );

        assertFalse(tips.isEmpty());
        String joined = String.join("\n", tips);
        assertFalse(joined.contains("\u2014"), "em dash must not appear");
        assertFalse(joined.contains("\u2013"), "en dash must not appear");
        assertTrue(joined.contains("Target section:"));
        assertTrue(joined.contains("What to change & why:"));
        assertTrue(joined.contains("Ready-to-copy rewrite:"));
        assertTrue(joined.toLowerCase().contains("kafka"));
    }
}
