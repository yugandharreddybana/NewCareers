package com.careerops.service;

import com.careerops.dto.ProfileEditorDtos.*;
import com.careerops.model.ProfileData.Basics;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Backfills empty / mangled AI import fields from deterministic section parsers
 * so preview and merge share the same enriched profile.
 */
@Component
@RequiredArgsConstructor
public class ImportProfileEnricher {

    private static final Pattern PHONE_SPLIT = Pattern.compile("^(\\+\\d{1,3})[\\s.-]*(.+)$");

    private final CvSkillExtractionService skillExtraction;

    public ImportedProfile enrich(ImportedProfile imported, String resumeText) {
        if (imported == null) {
            return imported;
        }
        String text = resumeText != null ? resumeText : "";
        List<CvMarkdownSections.Section> sections = CvMarkdownSections.parse(text);

        Basics basics = imported.basics() != null ? imported.basics() : new Basics();
        enrichBasics(basics, sections, text);

        List<ImportedSkill> skills = new ArrayList<>(nullSafe(imported.skills()));
        enrichSkills(skills, text);

        List<ImportedExperience> experience = new ArrayList<>(nullSafe(imported.experience()));
        List<ImportedExperience> parsedExp = parseExperience(sectionBody(sections, "Professional experience"));
        if (experience.isEmpty()) {
            experience.addAll(parsedExp);
        } else {
            experience = backfillExperienceBullets(sanitizeExperience(experience), parsedExp);
        }

        List<ImportedProject> projects = new ArrayList<>(nullSafe(imported.projects()));
        List<ImportedProject> parsedProj = parseProjects(sectionBody(sections, "Projects"));
        if (projects.isEmpty()) {
            projects.addAll(parsedProj);
        } else {
            projects = backfillProjectBullets(projects, parsedProj);
        }

        List<ImportedEducation> education = new ArrayList<>(nullSafe(imported.education()));
        if (education.isEmpty()) {
            education.addAll(parseEducation(sectionBody(sections, "Education")));
        } else {
            education = education.stream().map(this::cleanEducation).toList();
        }

        List<ImportedCertification> certifications = new ArrayList<>(nullSafe(imported.certifications()));
        if (certifications.isEmpty()) {
            for (CertificationsSectionParser.ParsedCertification c :
                    CertificationsSectionParser.parseNamedEntries(sectionBody(sections, "Certifications"))) {
                certifications.add(new ImportedCertification(
                        c.name(), c.issuer(), null, null, null, null, "", "", List.of()));
            }
        }

        return new ImportedProfile(
                basics,
                skills,
                imported.languages() != null ? imported.languages() : List.of(),
                experience,
                projects,
                education,
                certifications,
                imported.publications() != null ? imported.publications() : List.of(),
                imported.references() != null ? imported.references() : List.of(),
                imported.leftOut() != null ? imported.leftOut() : List.of(),
                imported.levels()
        );
    }

    private void enrichBasics(Basics basics, List<CvMarkdownSections.Section> sections, String text) {
        String headerBody = sectionBody(sections, "Header");
        String summaryBody = sectionBody(sections, "Professional summary");
        CvHeaderParser.HeaderData header = CvHeaderParser.parse(
                headerBody.isBlank() ? text.substring(0, Math.min(800, text.length())) : headerBody,
                null,
                null);

        if (blank(basics.getName()) && notBlank(header.displayName())) {
            basics.setName(header.displayName().trim());
        }
        if (blank(basics.getEmail()) && notBlank(header.email())) {
            basics.setEmail(header.email().trim());
        }
        if ((blank(basics.getPhoneNumber()) || blank(basics.getPhoneCountryCode())) && notBlank(header.phone())) {
            applyPhone(basics, header.phone());
        }
        if (blank(basics.getCity()) && notBlank(header.location())) {
            String[] parts = header.location().split(",", 2);
            basics.setCity(parts[0].trim());
            if (parts.length > 1 && blank(basics.getCountry())) {
                basics.setCountry(parts[1].trim());
            }
        }
        if (blank(basics.getLinkedin()) && notBlank(header.linkedInUrl())) {
            basics.setLinkedin(CvResumeTextNormalizer.normalizeUrl(header.linkedInUrl()));
        } else if (notBlank(basics.getLinkedin())) {
            basics.setLinkedin(CvResumeTextNormalizer.normalizeUrl(basics.getLinkedin()));
        }
        if (blank(basics.getGithub()) && notBlank(header.githubUrl())) {
            basics.setGithub(CvResumeTextNormalizer.normalizeUrl(header.githubUrl()));
        } else if (notBlank(basics.getGithub())) {
            basics.setGithub(CvResumeTextNormalizer.normalizeUrl(basics.getGithub()));
        }
        if (blank(basics.getWebsite()) && notBlank(header.portfolioUrl())) {
            basics.setWebsite(CvResumeTextNormalizer.normalizeUrl(header.portfolioUrl()));
        } else if (notBlank(basics.getWebsite())) {
            basics.setWebsite(CvResumeTextNormalizer.normalizeUrl(basics.getWebsite()));
        }
        if (blank(basics.getSummary()) && notBlank(summaryBody)) {
            basics.setSummary(summaryBody.trim());
        }
        String headline = ImportedProfileAdapter.sanitizeHeadline(basics.getHeadline(), basics.getSummary());
        basics.setHeadline(headline);
        if (blank(basics.getSummary()) && notBlank(summaryBody)) {
            basics.setSummary(summaryBody.trim());
        }
    }

    private void enrichSkills(List<ImportedSkill> skills, String text) {
        Set<String> seen = new HashSet<>();
        for (ImportedSkill s : skills) {
            if (s != null && s.name() != null) {
                seen.add(s.name().trim().toLowerCase(Locale.ROOT));
            }
        }
        for (String token : skillExtraction.extractFromSkillsSection(text)) {
            String key = token.trim().toLowerCase(Locale.ROOT);
            if (seen.add(key)) {
                skills.add(new ImportedSkill(token.trim(), true));
            }
        }
    }

    private List<ImportedExperience> parseExperience(String body) {
        List<ImportedExperience> out = new ArrayList<>();
        if (body.isBlank()) return out;
        for (String block : ExperienceSectionParser.splitIntoRoleBlocks(body)) {
            ExperienceSectionParser.ParsedRole role = ExperienceSectionParser.parseRoleBlock(block);
            if (role.title().isBlank() && role.company().isBlank()) continue;
            if (looksLikeBullet(role.title()) || looksLikeBullet(role.company())) continue;
            CvDateRangeParser.ParsedDateRange dates = CvDateRangeParser.parse(role.dates());
            out.add(new ImportedExperience(
                    role.title(),
                    role.company(),
                    role.location(),
                    "",
                    false,
                    String.join("\n", role.bullets()),
                    List.of(),
                    yearOf(dates.startDate()),
                    monthOf(dates.startDate()),
                    dates.current() ? null : yearOf(dates.endDate()),
                    dates.current() ? null : monthOf(dates.endDate()),
                    dates.current(),
                    List.of()
            ));
        }
        return out;
    }

    private List<ImportedExperience> sanitizeExperience(List<ImportedExperience> rows) {
        List<ImportedExperience> out = new ArrayList<>();
        for (ImportedExperience e : rows) {
            if (e == null) continue;
            if (looksLikeBullet(e.role()) || looksLikeBullet(e.company())) continue;
            boolean volunteering = Boolean.TRUE.equals(e.volunteering()) && !looksPaid(e);
            out.add(new ImportedExperience(
                    e.role(), e.company(), e.location(), e.descriptor(), volunteering,
                    e.bullets(), e.skills(), e.startYear(), e.startMonth(), e.endYear(), e.endMonth(),
                    e.current(), e.unverified()));
        }
        return out;
    }

    private static List<ImportedExperience> backfillExperienceBullets(
            List<ImportedExperience> rows, List<ImportedExperience> parsed) {
        if (parsed.isEmpty()) return rows;
        List<ImportedExperience> out = new ArrayList<>(rows.size());
        for (int i = 0; i < rows.size(); i++) {
            ImportedExperience e = rows.get(i);
            if (notBlank(e.bullets())) {
                out.add(e);
                continue;
            }
            ImportedExperience match = parsed.stream()
                    .filter(p -> sameLoose(p.role(), e.role()) || sameLoose(p.company(), e.company()))
                    .findFirst()
                    .orElse(i < parsed.size() ? parsed.get(i) : null);
            String bullets = match != null ? match.bullets() : e.bullets();
            out.add(new ImportedExperience(
                    e.role(), e.company(), e.location(), e.descriptor(), e.volunteering(),
                    bullets, e.skills(), e.startYear(), e.startMonth(), e.endYear(), e.endMonth(),
                    e.current(), e.unverified()));
        }
        return out;
    }

    private static List<ImportedProject> backfillProjectBullets(
            List<ImportedProject> rows, List<ImportedProject> parsed) {
        List<ImportedProject> out = new ArrayList<>(rows.size());
        for (int i = 0; i < rows.size(); i++) {
            ImportedProject p = rows.get(i);
            String bullets = p.bullets();
            if (!notBlank(bullets) && !parsed.isEmpty()) {
                ImportedProject match = parsed.stream()
                        .filter(pp -> sameLoose(pp.name(), p.name()))
                        .findFirst()
                        .orElse(i < parsed.size() ? parsed.get(i) : null);
                if (match != null && notBlank(match.bullets())) {
                    bullets = match.bullets();
                }
            }
            out.add(new ImportedProject(
                    p.name(),
                    CvResumeTextNormalizer.normalizeUrl(p.link()),
                    bullets,
                    p.skills(),
                    p.startYear(), p.startMonth(), p.endYear(), p.endMonth(), p.current(), p.unverified()));
        }
        return out;
    }

    private static boolean sameLoose(String a, String b) {
        if (a == null || b == null) return false;
        String la = a.trim().toLowerCase(Locale.ROOT);
        String lb = b.trim().toLowerCase(Locale.ROOT);
        return !la.isEmpty() && !lb.isEmpty() && (la.equals(lb) || la.contains(lb) || lb.contains(la));
    }

    private static boolean looksPaid(ImportedExperience e) {
        String blob = (nz(e.role()) + " " + nz(e.company()) + " " + nz(e.descriptor())).toLowerCase(Locale.ROOT);
        return blob.contains("freelance") || blob.contains("contract") || blob.contains("engineer")
                || blob.contains("developer") || blob.contains("inc") || blob.contains("ltd")
                || blob.contains("limited") || blob.contains("client:");
    }

    private List<ImportedProject> parseProjects(String body) {
        List<ImportedProject> out = new ArrayList<>();
        for (ProjectsSectionParser.ParsedProject p : ProjectsSectionParser.parseEntries(body)) {
            if (p.title().isBlank()) continue;
            out.add(new ImportedProject(
                    p.title(),
                    CvResumeTextNormalizer.normalizeUrl(p.url()),
                    p.description(),
                    p.techTags() != null ? p.techTags() : List.of(),
                    null, null, null, null, false, List.of()));
        }
        return out;
    }

    private List<ImportedEducation> parseEducation(String body) {
        List<ImportedEducation> out = new ArrayList<>();
        for (EducationSectionParser.ParsedEducation e : EducationSectionParser.parseEntries(body)) {
            out.add(new ImportedEducation(
                    e.degree(),
                    e.schoolName(),
                    join(e.fieldOfStudy(), e.location()),
                    yearOf(e.startYear()),
                    null,
                    yearOf(first(e.endYear(), e.graduationYear())),
                    null,
                    false,
                    List.of()));
        }
        return out;
    }

    private ImportedEducation cleanEducation(ImportedEducation e) {
        String school = nz(e.school());
        String degree = nz(e.degree());
        String notes = nz(e.notes());
        // Re-run strip via education parser helpers by re-parsing a synthetic block.
        var parsed = EducationSectionParser.parseEntries(degree + "\n" + school + "\n" + notes);
        if (!parsed.isEmpty()) {
            EducationSectionParser.ParsedEducation p = parsed.get(0);
            return new ImportedEducation(
                    notBlank(p.degree()) ? p.degree() : degree,
                    notBlank(p.schoolName()) ? p.schoolName() : school,
                    join(p.fieldOfStudy(), p.location().isBlank() ? notes : p.location()),
                    e.startYear() != null ? e.startYear() : yearOf(p.startYear()),
                    e.startMonth(),
                    e.endYear() != null ? e.endYear() : yearOf(first(p.endYear(), p.graduationYear())),
                    e.endMonth(),
                    e.current(),
                    e.unverified());
        }
        return e;
    }

    private static void applyPhone(Basics basics, String phone) {
        Matcher m = PHONE_SPLIT.matcher(phone.trim());
        if (m.matches()) {
            if (blank(basics.getPhoneCountryCode())) basics.setPhoneCountryCode(m.group(1));
            if (blank(basics.getPhoneNumber())) {
                basics.setPhoneNumber(m.group(2).replaceAll("[\\s.-]", "").trim());
            }
        } else if (blank(basics.getPhoneNumber())) {
            basics.setPhoneNumber(phone.replaceAll("[\\s.-]", "").trim());
        }
    }

    private static String sectionBody(List<CvMarkdownSections.Section> sections, String name) {
        for (CvMarkdownSections.Section s : sections) {
            if (name.equalsIgnoreCase(s.name())) {
                return s.body() != null ? s.body().trim() : "";
            }
        }
        return "";
    }

    private static boolean looksLikeBullet(String value) {
        if (value == null || value.isBlank()) return false;
        String v = value.trim();
        return v.length() > 90
                || v.startsWith("•")
                || v.toLowerCase(Locale.ROOT).startsWith("key achievement")
                || v.split("\\s+").length >= 12;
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

    private static <T> List<T> nullSafe(List<T> list) {
        return list != null ? list : List.of();
    }

    private static boolean blank(String v) { return v == null || v.isBlank(); }
    private static boolean notBlank(String v) { return !blank(v); }
    private static String nz(String v) { return v == null ? "" : v; }
    private static String first(String a, String b) {
        return notBlank(a) ? a : b;
    }
    private static String join(String a, String b) {
        if (blank(a)) return nz(b);
        if (blank(b)) return a;
        return a.trim() + ". " + b.trim();
    }
}
