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
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Maps legacy onboarding CV parse into profile ImportedProfile (regex/AI fallback). */
@Component
public class ImportedProfileAdapter {

    private static final Pattern PHONE_SPLIT = Pattern.compile("^(\\+\\d{1,3})[\\s.-]*(.+)$");

    private final CvSkillExtractionService skillExtraction;

    public ImportedProfileAdapter(CvSkillExtractionService skillExtraction) {
        this.skillExtraction = skillExtraction;
    }

    public ImportedProfile fromOnboarding(OnboardingCvParseResponse parsed, String resumeText) {
        String text = resumeText != null ? resumeText : "";
        List<CvMarkdownSections.Section> sections = CvMarkdownSections.parse(text);
        String headerBody = sectionBody(sections, "Header");
        String summaryBody = sectionBody(sections, "Professional summary");
        String certsBody = sectionBody(sections, "Certifications");
        String skillsBody = sectionBody(sections, "Skills");

        CvHeaderParser.HeaderData header = CvHeaderParser.parse(
                headerBody.isBlank() ? text.substring(0, Math.min(800, text.length())) : headerBody,
                null,
                null);

        Basics basics = new Basics();
        if (header.displayName() != null && !header.displayName().isBlank()) {
            basics.setName(header.displayName().trim());
        }
        String headline = sanitizeHeadline(parsed.headline(), summaryBody);
        String summary = !summaryBody.isBlank() ? summaryBody.trim() : "";
        if (summary.isBlank() && parsed.headline() != null && parsed.headline().length() > 120) {
            summary = parsed.headline().trim();
        }
        basics.setHeadline(headline);
        basics.setSummary(summary);
        if (header.email() != null) basics.setEmail(header.email());
        applyPhone(basics, header.phone());
        applyLocation(basics, header.location());
        basics.setLinkedin(nz(first(parsed.linkedInUrl(), header.linkedInUrl())));
        basics.setGithub(nz(first(parsed.githubUrl(), header.githubUrl())));
        basics.setWebsite(nz(first(parsed.websiteUrl(), header.portfolioUrl())));
        basics.setLinkedin(CvResumeTextNormalizer.normalizeUrl(basics.getLinkedin()));
        basics.setGithub(CvResumeTextNormalizer.normalizeUrl(basics.getGithub()));
        basics.setWebsite(CvResumeTextNormalizer.normalizeUrl(basics.getWebsite()));

        List<ImportedSkill> skills = new ArrayList<>();
        List<String> fromParse = parsed.extractedTechStack() != null ? parsed.extractedTechStack() : List.of();
        List<String> fromSection = skillExtraction.extractFromSkillsSection(text);
        for (String s : mergeSkills(fromParse, fromSection)) {
            skills.add(new ImportedSkill(s, true));
        }
        if (skills.isEmpty() && !skillsBody.isBlank()) {
            for (String s : skillExtraction.extractFromSkillsSection("## Skills\n" + skillsBody)) {
                skills.add(new ImportedSkill(s, true));
            }
        }

        List<ImportedExperience> experience = new ArrayList<>();
        if (parsed.workExperience() != null) {
            for (OnboardingCvParseWorkEntry w : parsed.workExperience()) {
                if (w == null) continue;
                String role = nz(w.jobTitle());
                String company = nz(w.companyName());
                if (looksLikeBullet(role) || looksLikeBullet(company)) {
                    continue;
                }
                experience.add(new ImportedExperience(
                        role,
                        company,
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
                        CvResumeTextNormalizer.normalizeUrl(nz(p.url())),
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
                        joinNotes(e.fieldOfStudy(), e.location()),
                        yearOf(e.startYear()),
                        null,
                        yearOf(first(e.endYear(), e.graduationYear())),
                        null,
                        false,
                        List.of()
                ));
            }
        }

        List<ImportedCertification> certifications = new ArrayList<>();
        for (CertificationsSectionParser.ParsedCertification c : CertificationsSectionParser.parseNamedEntries(certsBody)) {
            certifications.add(new ImportedCertification(
                    c.name(), c.issuer(), null, null, null, null, "", "", List.of()));
        }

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

    static String sanitizeHeadline(String rawHeadline, String summaryBody) {
        String headline = rawHeadline != null ? rawHeadline.trim() : "";
        if (headline.isBlank()) {
            return inferShortHeadline(summaryBody);
        }
        // Never keep a mid-sentence wrap fragment as the headline.
        if (Character.isLowerCase(headline.charAt(0))
                || headline.matches("(?i)^(that|and|with|to|for|of|in|on|as|or|the)\\b.*")
                || (headline.length() > 120 && summaryBody != null && summaryBody.contains(headline))) {
            return inferShortHeadline(summaryBody);
        }
        if (headline.length() > 120) {
            return inferShortHeadline(summaryBody.isBlank() ? headline : summaryBody);
        }
        return headline;
    }

    private static String inferShortHeadline(String summaryBody) {
        if (summaryBody == null || summaryBody.isBlank()) {
            return "Full Stack Software Engineer";
        }
        for (String raw : summaryBody.split("\\r?\\n")) {
            String line = raw.strip();
            if (line.isBlank() || line.length() > 90) continue;
            if (Character.isLowerCase(line.charAt(0))) continue;
            if (line.matches("(?i).*(email|phone|linkedin|github|@).*")) continue;
            if (line.matches("(?i)^(that|and|with|to|for|of|in|on|as|or|the)\\b.*")) continue;
            // Prefer a role-like opening clause.
            if (line.matches("(?i).*(engineer|developer|designer|manager|architect|analyst).*")) {
                String clipped = line.replaceAll("(?i)\\s+with\\b.*", "").trim();
                if (clipped.length() >= 8 && clipped.length() <= 90) {
                    return clipped;
                }
            }
        }
        return "Full Stack Software Engineer";
    }

    private static void applyPhone(Basics basics, String phone) {
        if (phone == null || phone.isBlank()) return;
        String cleaned = phone.trim();
        Matcher m = PHONE_SPLIT.matcher(cleaned);
        if (m.matches()) {
            basics.setPhoneCountryCode(m.group(1));
            basics.setPhoneNumber(m.group(2).replaceAll("[\\s.-]", "").trim());
        } else {
            basics.setPhoneNumber(cleaned.replaceAll("[\\s.-]", ""));
        }
    }

    private static void applyLocation(Basics basics, String location) {
        if (location == null || location.isBlank()) return;
        String[] parts = location.split(",", 2);
        if (parts.length == 2) {
            basics.setCity(parts[0].trim());
            basics.setCountry(parts[1].trim());
        } else {
            basics.setCity(location.trim());
        }
    }

    private static List<String> mergeSkills(List<String> primary, List<String> secondary) {
        LinkedCaseSet out = new LinkedCaseSet();
        if (primary != null) primary.forEach(out::add);
        if (secondary != null) secondary.forEach(out::add);
        return out.values;
    }

    private static final class LinkedCaseSet {
        private final List<String> values = new ArrayList<>();
        private final java.util.HashSet<String> keys = new java.util.HashSet<>();
        void add(String s) {
            if (s == null || s.isBlank()) return;
            String key = s.trim().toLowerCase(Locale.ROOT);
            if (keys.add(key)) values.add(s.trim());
        }
    }

    private static boolean looksLikeBullet(String value) {
        if (value == null || value.isBlank()) return false;
        String v = value.trim();
        return v.length() > 90
                || v.startsWith("•")
                || v.toLowerCase(Locale.ROOT).startsWith("key achievement")
                || (v.split("\\s+").length >= 12 && v.contains(" "));
    }

    private static String sectionBody(List<CvMarkdownSections.Section> sections, String name) {
        for (CvMarkdownSections.Section s : sections) {
            if (name.equalsIgnoreCase(s.name())) {
                return s.body() != null ? s.body().trim() : "";
            }
        }
        return "";
    }

    private static String joinNotes(String field, String location) {
        List<String> parts = new ArrayList<>();
        if (field != null && !field.isBlank()) parts.add(field.trim());
        if (location != null && !location.isBlank()) parts.add(location.trim());
        return String.join(". ", parts);
    }

    private static String nz(String v) { return v == null ? "" : v; }

    private static String first(String a, String b) {
        if (a != null && !a.isBlank()) return a;
        return b;
    }

    private static Integer yearOf(String date) {
        if (date == null || date.isBlank()) return null;
        Matcher m = Pattern.compile("(19|20)\\d{2}").matcher(date);
        if (m.find()) {
            try { return Integer.parseInt(m.group()); } catch (NumberFormatException ignored) {}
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
