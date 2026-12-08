package com.careerops.service;

import com.careerops.dto.ProfileEditorDtos.ImportedCertification;
import com.careerops.dto.ProfileEditorDtos.ImportedEducation;
import com.careerops.dto.ProfileEditorDtos.ImportedExperience;
import com.careerops.dto.ProfileEditorDtos.ImportedProfile;
import com.careerops.dto.ProfileEditorDtos.ImportedProject;
import com.careerops.dto.ProfileEditorDtos.ImportedSkill;
import com.careerops.model.ProfileData;
import com.careerops.model.ProfileData.Basics;
import com.careerops.model.ProfileData.SkillItem;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Objects;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * End-to-end fixture for the 2-page developer resume layout:
 * right-aligned dates, pipe header/certs, Name|URL projects, 35+ categorized skills.
 */
class CvResumeImportFixtureTest {

    private static String rawFixture;
    private static String normalized;

    @BeforeAll
    static void loadFixture() throws IOException {
        rawFixture = new String(
                Objects.requireNonNull(
                                CvResumeImportFixtureTest.class.getResourceAsStream(
                                        "/fixtures/yugandhar-resume-layout.txt"))
                        .readAllBytes(),
                StandardCharsets.UTF_8);
        normalized = CvResumeTextNormalizer.normalize(rawFixture);
    }

    @Test
    void normalizer_rewritesHomoglyphsAndBareUrls() {
        assertThat(normalized).contains("Yugandhar Reddy BANA");
        assertThat(normalized).doesNotContain("ΒΑΝΑ");
        assertThat(normalized).contains("https://linkedin.com/in/yugandhar-reddy-bana");
        assertThat(normalized).contains("https://github.com/yugandharreddybana");
        assertThat(normalized).contains("https://portfolio-pghq.onrender.com");
        assertThat(normalized).contains("https://finance-tracker-frontend-woad.vercel.app");
        assertThat(normalized).contains("https://github.com/yugandharreddybana/ARIA-V1");
        assertThat(normalized).doesNotContain("–");
        assertThat(normalized).contains("April 2024 - Present");
    }

    @Test
    void headerParser_extractsContactAndLinksFromPipeLine() {
        var sections = CvMarkdownSections.parse(normalized);
        String header = sections.stream()
                .filter(s -> "Header".equalsIgnoreCase(s.name()))
                .map(CvMarkdownSections.Section::body)
                .findFirst()
                .orElse(normalized.substring(0, Math.min(500, normalized.length())));

        CvHeaderParser.HeaderData data = CvHeaderParser.parse(header, null, null);
        assertThat(data.displayName()).containsIgnoringCase("Yugandhar");
        assertThat(data.email()).isEqualToIgnoringCase("banayugandhar89@outlook.com");
        assertThat(data.phone()).contains("9030774761");
        assertThat(data.location()).containsIgnoringCase("Hyderabad");
        assertThat(data.linkedInUrl()).startsWith("https://linkedin.com/in/");
        assertThat(data.githubUrl()).startsWith("https://github.com/");
        assertThat(data.portfolioUrl()).startsWith("https://");
    }

    @Test
    void regexSections_parseExperienceProjectsEducationCertsAndSkills() {
        var sections = CvMarkdownSections.parse(normalized);
        String experience = body(sections, "Professional experience");
        String projects = body(sections, "Projects");
        String education = body(sections, "Education");
        String certs = body(sections, "Certifications");
        String skills = body(sections, "Skills");
        String summary = body(sections, "Professional summary");

        assertThat(summary).contains("create real value for customers and businesses");
        assertThat(summary.toLowerCase()).doesNotStartWith("that create");

        var roles = ExperienceSectionParser.splitIntoRoleBlocks(experience).stream()
                .map(ExperienceSectionParser::parseRoleBlock)
                .filter(r -> !r.title().isBlank() || !r.company().isBlank())
                .toList();
        assertThat(roles).hasSizeGreaterThanOrEqualTo(2);
        assertThat(roles.get(0).title()).containsIgnoringCase("Freelance Full Stack");
        assertThat(roles.get(0).company()).containsIgnoringCase("Incedo");
        assertThat(roles.stream().noneMatch(r -> r.title().length() > 80 && r.title().contains(" "))).isTrue();

        var projectEntries = ProjectsSectionParser.parseEntries(projects);
        assertThat(projectEntries).hasSizeGreaterThanOrEqualTo(2);
        assertThat(projectEntries.get(0).title()).containsIgnoringCase("Personal Finance Tracker");
        assertThat(projectEntries.get(0).url()).startsWith("https://");
        assertThat(projectEntries.get(1).title()).containsIgnoringCase("ARIA");
        assertThat(projectEntries.get(1).url()).contains("github.com");

        var edu = EducationSectionParser.parseEntries(education);
        assertThat(edu).hasSizeGreaterThanOrEqualTo(2);
        assertThat(edu.get(0).schoolName()).containsIgnoringCase("National College of Ireland");
        assertThat(edu.get(0).schoolName()).doesNotContain("January");
        assertThat(edu.get(0).degree()).containsIgnoringCase("Data Analytics");
        assertThat(edu.get(0).degree()).doesNotContain("Dublin");
        assertThat(edu.get(0).location()).containsIgnoringCase("Dublin");
        assertThat(edu.get(0).startYear()).isEqualTo("2024");
        assertThat(edu.get(0).endYear()).isEqualTo("2025");

        var certEntries = CertificationsSectionParser.parseNamedEntries(certs);
        assertThat(certEntries).hasSizeGreaterThanOrEqualTo(4);
        assertThat(certEntries.stream().map(CertificationsSectionParser.ParsedCertification::name))
                .anyMatch(n -> n.contains("AWS Certified Cloud Practitioner"));
        assertThat(certEntries.stream().map(CertificationsSectionParser.ParsedCertification::issuer))
                .anyMatch(i -> i.equalsIgnoreCase("AWS") || i.equalsIgnoreCase("Amazon Web Services")
                        || i.equalsIgnoreCase("Meta") || i.equalsIgnoreCase("IBM")
                        || i.equalsIgnoreCase("Google"));

        List<String> skillTokens = new CvSkillExtractionService().extractFromSkillsSection(normalized);
        assertThat(skillTokens.size()).isGreaterThanOrEqualTo(30);
        assertThat(skillTokens).anyMatch(s -> s.equalsIgnoreCase("TypeScript"));
        assertThat(skillTokens).anyMatch(s -> s.equalsIgnoreCase("Node.js") || s.equalsIgnoreCase("Nodejs"));
        assertThat(skillTokens).anyMatch(s -> s.equalsIgnoreCase("Docker"));
        assertThat(skillTokens).anyMatch(s -> s.toLowerCase().contains("jwt"));
    }

    @Test
    void merge_preservesAllSkillsAndOverwritesDevEmail() {
        Basics existingBasics = new Basics();
        existingBasics.setName("Dev User");
        existingBasics.setEmail("dev@careerops.ie");
        existingBasics.setCity("Dublin");

        ProfileData existing = ProfileData.builder()
                .basics(existingBasics)
                .skills(List.of(new SkillItem("id-old", "LegacySkill", "")))
                .experience(List.of())
                .build();

        Basics importedBasics = new Basics();
        importedBasics.setName("Yugandhar Reddy Bana");
        importedBasics.setEmail("banayugandhar89@outlook.com");
        importedBasics.setPhoneCountryCode("+91");
        importedBasics.setPhoneNumber("9030774761");
        importedBasics.setCity("Hyderabad");
        importedBasics.setCountry("India");
        importedBasics.setLinkedin("https://linkedin.com/in/yugandhar-reddy-bana");
        importedBasics.setGithub("https://github.com/yugandharreddybana");
        importedBasics.setWebsite("https://portfolio-pghq.onrender.com");
        importedBasics.setHeadline("Full Stack Software Engineer");
        importedBasics.setSummary(
                "Full Stack Software Engineer with hands-on experience building scalable web applications "
                        + "using React, Node.js, and cloud platforms. Passionate about shipping reliable products "
                        + "that create real value for customers and businesses.");

        List<ImportedSkill> skills = List.of(
                new ImportedSkill("TypeScript", true),
                new ImportedSkill("Node.js", true),
                new ImportedSkill("AWS", true),
                new ImportedSkill("Docker", true),
                new ImportedSkill("CI/CD", true),
                new ImportedSkill("JWT Authentication", true),
                new ImportedSkill("Confluence", true),
                new ImportedSkill("Jest", true),
                new ImportedSkill("React Testing Library", true),
                new ImportedSkill("JUnit", true),
                new ImportedSkill("Integration Testing", true),
                new ImportedSkill("Prompt Engineering", true),
                new ImportedSkill("LangChain", true),
                new ImportedSkill("OpenAI API", true),
                new ImportedSkill("RAG", true),
                new ImportedSkill("React", true),
                new ImportedSkill("Next.js", true),
                new ImportedSkill("Java", true),
                new ImportedSkill("Python", true),
                new ImportedSkill("SQL", true),
                new ImportedSkill("PostgreSQL", true),
                new ImportedSkill("MongoDB", true),
                new ImportedSkill("Redis", true),
                new ImportedSkill("Spring Boot", true),
                new ImportedSkill("Express", true),
                new ImportedSkill("REST APIs", true),
                new ImportedSkill("GitHub Actions", true),
                new ImportedSkill("HTML", true),
                new ImportedSkill("CSS", true),
                new ImportedSkill("Tailwind CSS", true),
                new ImportedSkill("Jira", true),
                new ImportedSkill("Agile", true),
                new ImportedSkill("JavaScript", true),
                new ImportedSkill("Extra1", true),
                new ImportedSkill("Extra2", true),
                new ImportedSkill("Extra3", true));
        assertThat(skills).hasSizeGreaterThanOrEqualTo(36);

        ImportedProfile imported = new ImportedProfile(
                importedBasics,
                skills,
                List.of(),
                List.of(new ImportedExperience(
                        "Freelance Full Stack Engineer",
                        "Incedo Technologies Solutions Limited (Client: Shaping Success Stories)",
                        "Remote",
                        "",
                        false,
                        "Delivered end-to-end features",
                        List.of(),
                        2024,
                        4,
                        null,
                        null,
                        true,
                        List.of())),
                List.of(new ImportedProject(
                        "Personal Finance Tracker with AI",
                        "https://finance-tracker-frontend-woad.vercel.app",
                        "Built an AI-assisted budgeting dashboard",
                        List.of(),
                        null,
                        null,
                        null,
                        null,
                        false,
                        List.of())),
                List.of(new ImportedEducation(
                        "M.Sc. in Data Analytics (2:1)",
                        "National College of Ireland",
                        "Dublin, Ireland",
                        2024,
                        1,
                        2025,
                        3,
                        false,
                        List.of())),
                List.of(
                        new ImportedCertification("AWS Certified Cloud Practitioner", "AWS", null, null, null, null, "", "", List.of()),
                        new ImportedCertification("Meta Front-End Developer", "Meta", null, null, null, null, "", "", List.of()),
                        new ImportedCertification("IBM Java Developer Professional Certificate", "IBM", null, null, null, null, "", "", List.of()),
                        new ImportedCertification("Google Prompting Essentials Specialisation", "Google", null, null, null, null, "", "", List.of())),
                List.of(),
                List.of(),
                List.of(),
                null);

        ProfileData merged = new ProfileImportApplyService().apply(existing, imported, "replace");

        assertThat(merged.getBasics().getEmail()).isEqualTo("banayugandhar89@outlook.com");
        assertThat(merged.getBasics().getPhoneCountryCode()).isEqualTo("+91");
        assertThat(merged.getBasics().getPhoneNumber()).isEqualTo("9030774761");
        assertThat(merged.getBasics().getSummary()).contains("create real value");
        assertThat(merged.getBasics().getHeadline()).isEqualTo("Full Stack Software Engineer");
        assertThat(merged.getBasics().getHeadline()).doesNotContain("create real value");
        assertThat(merged.getSkills()).hasSizeGreaterThanOrEqualTo(36);
        assertThat(merged.getSkills().stream().map(SkillItem::getName))
                .anyMatch(n -> n.equalsIgnoreCase("TypeScript"));
        assertThat(merged.getExperience()).hasSize(1);
        assertThat(merged.getExperience().get(0).isVolunteering()).isFalse();
        assertThat(merged.getProjects()).hasSize(1);
        assertThat(merged.getEducation().get(0).getSchool()).doesNotContain("January");
        assertThat(merged.getCertifications()).hasSize(4);
    }

    private static String body(List<CvMarkdownSections.Section> sections, String name) {
        return sections.stream()
                .filter(s -> name.equalsIgnoreCase(s.name()))
                .map(CvMarkdownSections.Section::body)
                .findFirst()
                .orElse("");
    }
}
