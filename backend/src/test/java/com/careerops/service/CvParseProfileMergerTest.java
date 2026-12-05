package com.careerops.service;

import com.careerops.dto.AuthDtos.OnboardingCvParseEducationEntry;
import com.careerops.dto.AuthDtos.OnboardingCvParseProjectEntry;
import com.careerops.dto.AuthDtos.OnboardingCvParseResponse;
import com.careerops.dto.AuthDtos.OnboardingCvParseWorkEntry;
import com.careerops.model.UserProfile;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class CvParseProfileMergerTest {

    @Test
    void copiesParsedSectionsAndLeavesBlankOnesAlone() {
        UserProfile profile = UserProfile.builder()
                .location("Cork")
                .goalTitle("Keep me")
                .salaryMin(50_000)
                .build();

        OnboardingCvParseResponse parsed = new OnboardingCvParseResponse(
                "# cv",
                "Backend engineer",
                List.of(new OnboardingCvParseWorkEntry(
                        "Engineer", "Acme", "2020-01", "", true, "Built APIs", "Dublin")),
                List.of(new OnboardingCvParseEducationEntry(
                        "TCD", "BSc Computer Science", "Computer Science", "2016", "2020", "2020", "Dublin")),
                List.of(new OnboardingCvParseProjectEntry(
                        "Ledger", "A side project", "github.com/me/ledger", null, List.of("Java"))),
                1, 1, 1,
                "https://linkedin.com/in/me",
                null,
                null,
                List.of("Java", "Java", "Spring"),
                List.of("Backend Engineer"),
                "ai",
                List.of());

        CvParseProfileMerger.apply(profile, parsed);

        assertEquals("Backend engineer", profile.getGoalTitle());
        assertEquals("Dublin", profile.getLocation());
        assertEquals(50_000, profile.getSalaryMin());
        assertEquals(1, profile.getWorkExperience().size());
        assertEquals("Engineer", profile.getWorkExperience().get(0).getJobTitle());
        assertEquals("TCD", profile.getEducation().get(0).getSchoolName());
        assertEquals("2020", profile.getEducation().get(0).getGraduationYear());
        assertEquals("Ledger", profile.getPortfolioItems().get(0).getTitle());
        assertEquals("https://github.com/me/ledger", profile.getPortfolioItems().get(0).getUrl());
        assertEquals(List.of("Java", "Spring"), List.of(profile.getTechStack()));
        assertEquals("https://linkedin.com/in/me", profile.getLinkedInUrl());
        assertNull(profile.getGithubUrl());
    }
}
