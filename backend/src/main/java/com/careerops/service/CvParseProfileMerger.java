package com.careerops.service;

import com.careerops.dto.AuthDtos.OnboardingCvParseEducationEntry;
import com.careerops.dto.AuthDtos.OnboardingCvParseProjectEntry;
import com.careerops.dto.AuthDtos.OnboardingCvParseResponse;
import com.careerops.dto.AuthDtos.OnboardingCvParseWorkEntry;
import com.careerops.model.UserProfile;
import com.careerops.model.UserProfile.EducationEntry;
import com.careerops.model.UserProfile.PortfolioItem;
import com.careerops.model.UserProfile.WorkExperienceEntry;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.UUID;

/**
 * Copies a CV parse onto a profile. Blank parse sections leave the existing value.
 */
final class CvParseProfileMerger {

    private CvParseProfileMerger() {}

    static void apply(UserProfile profile, OnboardingCvParseResponse parsed) {
        String headline = clipAtWord(parsed.headline(), 160);
        if (headline != null) {
            profile.setGoalTitle(headline);
        }

        String location = firstLocation(parsed);
        if (location != null) {
            profile.setLocation(location);
        }

        List<WorkExperienceEntry> work = mapWork(parsed.workExperience());
        if (!work.isEmpty()) {
            profile.setWorkExperience(work);
        }

        List<EducationEntry> education = mapEducation(parsed.education());
        if (!education.isEmpty()) {
            profile.setEducation(education);
        }

        List<PortfolioItem> projects = mapProjects(parsed.projects());
        if (!projects.isEmpty()) {
            profile.setPortfolioItems(projects);
        }

        String[] tech = cap(parsed.extractedTechStack(), 80);
        if (tech.length > 0) {
            profile.setTechStack(tech);
        }

        String[] roles = cap(parsed.extractedTargetRoles(), 20);
        if (roles.length > 0) {
            profile.setTargetRoles(roles);
        }

        String linkedIn = url(parsed.linkedInUrl());
        if (linkedIn != null) {
            profile.setLinkedInUrl(linkedIn);
        }
        String github = url(parsed.githubUrl());
        if (github != null) {
            profile.setGithubUrl(github);
        }
        String website = url(parsed.websiteUrl());
        if (website != null) {
            profile.setWebsiteUrl(website);
        }
    }

    private static List<WorkExperienceEntry> mapWork(List<OnboardingCvParseWorkEntry> rows) {
        List<WorkExperienceEntry> out = new ArrayList<>();
        if (rows == null) {
            return out;
        }
        for (OnboardingCvParseWorkEntry row : rows) {
            if (row == null) {
                continue;
            }
            String title = clip(row.jobTitle(), 200);
            String company = clip(row.companyName(), 200);
            if (title == null && company == null) {
                continue;
            }
            if (out.size() == 20) {
                break;
            }
            out.add(WorkExperienceEntry.builder()
                    .jobTitle(title == null ? "" : title)
                    .companyName(company == null ? "" : company)
                    .startDate(clip(row.startDate(), 32))
                    .endDate(clip(row.endDate(), 32))
                    .current(row.current())
                    .description(clip(row.description(), 4000))
                    .location(clip(row.location(), 100))
                    .build());
        }
        return out;
    }

    private static List<EducationEntry> mapEducation(List<OnboardingCvParseEducationEntry> rows) {
        List<EducationEntry> out = new ArrayList<>();
        if (rows == null) {
            return out;
        }
        for (OnboardingCvParseEducationEntry row : rows) {
            if (row == null) {
                continue;
            }
            String school = clip(row.schoolName(), 200);
            String degree = clip(row.degree(), 200);
            if (school == null && degree == null) {
                continue;
            }
            if (out.size() == 20) {
                break;
            }
            String endYear = clip(firstNonBlank(row.endYear(), row.graduationYear()), 16);
            out.add(EducationEntry.builder()
                    .schoolName(school == null ? "" : school)
                    .degree(degree == null ? "" : degree)
                    .degreeTitle(degree == null ? "" : degree)
                    .fieldOfStudy(clip(row.fieldOfStudy(), 200))
                    .startYear(clip(row.startYear(), 16))
                    .endYear(endYear)
                    .graduationYear(endYear)
                    .location(clip(row.location(), 100))
                    .build());
        }
        return out;
    }

    private static List<PortfolioItem> mapProjects(List<OnboardingCvParseProjectEntry> rows) {
        List<PortfolioItem> out = new ArrayList<>();
        if (rows == null) {
            return out;
        }
        for (OnboardingCvParseProjectEntry row : rows) {
            if (row == null) {
                continue;
            }
            String title = clip(row.title(), 100);
            if (title == null) {
                continue;
            }
            if (out.size() == 20) {
                break;
            }
            out.add(PortfolioItem.builder()
                    .id(UUID.randomUUID().toString())
                    .title(title)
                    .url(url(row.url()))
                    .description(clip(row.description(), 1000))
                    .techTags(row.techTags() == null ? List.of() : row.techTags())
                    .location(clip(row.location(), 100))
                    .build());
        }
        return out;
    }

    private static String firstLocation(OnboardingCvParseResponse parsed) {
        if (parsed.workExperience() != null) {
            for (OnboardingCvParseWorkEntry row : parsed.workExperience()) {
                String location = row == null ? null : normalizeLocation(row.location());
                if (location != null) {
                    return location;
                }
            }
        }
        if (parsed.education() != null) {
            for (OnboardingCvParseEducationEntry row : parsed.education()) {
                String location = row == null ? null : normalizeLocation(row.location());
                if (location != null) {
                    return location;
                }
            }
        }
        return null;
    }

    /** Prefer a trailing city/country fragment over company taglines glued onto location. */
    private static String normalizeLocation(String raw) {
        String clipped = clip(raw, 100);
        if (clipped == null) {
            return null;
        }
        java.util.regex.Matcher cityCountry = java.util.regex.Pattern
                .compile("(?i)\\b([A-Z][A-Za-z .'-]{1,40},\\s*(?:Ireland|UK|USA|United States|India|Germany|France|Spain|Netherlands|Canada|Australia))\\s*$")
                .matcher(clipped);
        if (cityCountry.find()) {
            return cityCountry.group(1).trim();
        }
        // Reject obvious tagline+place mashups (too many title-case words before the city).
        String[] words = clipped.split("\\s+");
        if (words.length >= 5 && clipped.matches("(?i).*\\b(dublin|london|ireland|india|hyderabad)\\b.*")) {
            java.util.regex.Matcher trailing = java.util.regex.Pattern
                    .compile("(?i)\\b((?:Dublin|London|Hyderabad|Cork|Galway|Manchester|Berlin)(?:,\\s*[A-Za-z .'-]+)?)$")
                    .matcher(clipped);
            if (trailing.find()) {
                return trailing.group(1).trim();
            }
        }
        return clipped;
    }

    private static String clipAtWord(String raw, int max) {
        String clipped = clip(raw, max);
        if (clipped == null || clipped.length() < max) {
            return clipped;
        }
        // clip() hard-cut at max; trim back to last whitespace so we do not end mid-word.
        String hard = raw.trim().substring(0, Math.min(max, raw.trim().length()));
        int lastSpace = hard.lastIndexOf(' ');
        if (lastSpace > max / 2) {
            return hard.substring(0, lastSpace).trim();
        }
        return hard.trim();
    }

    private static String[] cap(List<String> values, int max) {
        if (values == null || values.isEmpty()) {
            return new String[0];
        }
        LinkedHashSet<String> seen = new LinkedHashSet<>();
        for (String value : values) {
            String clipped = clip(value, 80);
            if (clipped == null) {
                continue;
            }
            seen.add(clipped);
            if (seen.size() == max) {
                break;
            }
        }
        return seen.toArray(String[]::new);
    }

    private static String url(String raw) {
        String trimmed = clip(raw, 500);
        if (trimmed == null) {
            return null;
        }
        if (trimmed.startsWith("www.")) {
            return "https://" + trimmed;
        }
        if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
            return "https://" + trimmed;
        }
        return trimmed;
    }

    private static String firstNonBlank(String a, String b) {
        String first = clip(a, 16);
        return first != null ? first : b;
    }

    private static String clip(String raw, int max) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max);
    }
}
