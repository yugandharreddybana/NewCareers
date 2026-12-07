package com.careerops.service;

import com.careerops.dto.AuthDtos.OnboardingCvParseEducationEntry;
import com.careerops.dto.AuthDtos.OnboardingCvParseProjectEntry;
import com.careerops.dto.AuthDtos.OnboardingCvParseResponse;
import com.careerops.dto.AuthDtos.OnboardingCvParseWorkEntry;
import com.careerops.dto.ProfileEditorDtos.*;
import com.careerops.model.ProfileData.Basics;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/** Maps legacy onboarding CV parse into profile ImportedProfile (regex/AI fallback). */
@Component
public class ImportedProfileAdapter {

    public ImportedProfile fromOnboarding(OnboardingCvParseResponse parsed, String resumeText) {
        Basics basics = new Basics();
        if (parsed.headline() != null) {
            if (parsed.headline().length() > 120) {
                basics.setSummary(parsed.headline());
            } else {
                basics.setHeadline(parsed.headline());
            }
        }
        if (parsed.linkedInUrl() != null) basics.setLinkedin(parsed.linkedInUrl());
        if (parsed.githubUrl() != null) basics.setGithub(parsed.githubUrl());
        if (parsed.websiteUrl() != null) basics.setWebsite(parsed.websiteUrl());

        List<ImportedSkill> skills = new ArrayList<>();
        if (parsed.extractedTechStack() != null) {
            for (String s : parsed.extractedTechStack()) {
                if (s != null && !s.isBlank()) skills.add(new ImportedSkill(s.trim(), true));
            }
        }

        List<ImportedExperience> experience = new ArrayList<>();
        if (parsed.workExperience() != null) {
            for (OnboardingCvParseWorkEntry w : parsed.workExperience()) {
                experience.add(new ImportedExperience(
                        nz(w.jobTitle()),
                        nz(w.companyName()),
                        nz(w.location()),
                        "",
                        false,
                        nz(w.description()),
                        List.of(),
                        yearOf(w.startDate()),
                        monthOf(w.startDate()),
                        w.current() ? null : yearOf(w.endDate()),
                        w.current() ? null : monthOf(w.endDate()),
                        w.current(),
                        List.of()
                ));
            }
        }

        List<ImportedProject> projects = new ArrayList<>();
        if (parsed.projects() != null) {
            for (OnboardingCvParseProjectEntry p : parsed.projects()) {
                projects.add(new ImportedProject(
                        nz(p.title()),
                        nz(p.url()),
                        nz(p.description()),
                        p.techTags() != null ? p.techTags() : List.of(),
                        null, null, null, null, false, List.of()
                ));
            }
        }

        List<ImportedEducation> education = new ArrayList<>();
        if (parsed.education() != null) {
            for (OnboardingCvParseEducationEntry e : parsed.education()) {
                education.add(new ImportedEducation(
                        nz(e.degree()),
                        nz(e.schoolName()),
                        nz(e.fieldOfStudy()),
                        yearOf(e.startYear()),
                        null,
                        yearOf(first(e.endYear(), e.graduationYear())),
                        null,
                        false,
                        List.of()
                ));
            }
        }

        List<ImportedCertification> certifications = List.of();

        List<String> leftOut = parsed.parseWarnings() != null ? parsed.parseWarnings() : List.of();
        return new ImportedProfile(
                basics,
                skills,
                List.of(),
                experience,
                projects,
                education,
                certifications,
                List.of(),
                List.of(),
                leftOut,
                null
        );
    }

    private static String nz(String v) { return v == null ? "" : v; }

    private static String first(String a, String b) {
        if (a != null && !a.isBlank()) return a;
        return b;
    }

    private static Integer yearOf(String date) {
        if (date == null || date.isBlank()) return null;
        String digits = date.trim().replaceAll("[^0-9].*", "");
        if (digits.length() >= 4) {
            try { return Integer.parseInt(digits.substring(0, 4)); } catch (NumberFormatException ignored) {}
        }
        return null;
    }

    private static Integer monthOf(String date) {
        if (date == null || !date.contains("-")) return null;
        String[] parts = date.trim().split("-");
        if (parts.length < 2) return null;
        try {
            int m = Integer.parseInt(parts[1]);
            return m >= 1 && m <= 12 ? m : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
