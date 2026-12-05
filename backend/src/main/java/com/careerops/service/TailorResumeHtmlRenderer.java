package com.careerops.service;



import com.careerops.model.Job;

import com.careerops.model.User;

import com.careerops.model.UserProfile;

import com.fasterxml.jackson.databind.JsonNode;

import org.springframework.core.io.ClassPathResource;

import org.springframework.stereotype.Component;



import java.io.IOException;

import java.nio.charset.StandardCharsets;

import java.util.ArrayList;

import java.util.List;

import java.util.Locale;

import java.util.regex.Pattern;



/**

 * Renders tailored CV content using resume-template.html (ATS-safe styling).

 * Every section from resume.md / sections[] appears in order - nothing dropped.

 */

@Component

public class TailorResumeHtmlRenderer {



    private static final Pattern CATEGORY_LINE = Pattern.compile(

        "^\\s*([A-Za-z][A-Za-z &/\\-]{0,32}):\\s*(.+)$");



    private static final Pattern SKILL_CATEGORY_SPLIT = Pattern.compile(

        "(?=(?i)(?:technical skills|soft skills|frontend|backend|tools|languages)\\s*:)");



    private final String template;



    public TailorResumeHtmlRenderer() throws IOException {

        this.template = new ClassPathResource("career-ops-skills/references/resume-template.html")

            .getContentAsString(StandardCharsets.UTF_8);

    }



    /** Backward-compatible entry when User/Job context is unavailable. */

    public String render(UserProfile profile, String summary, JsonNode sections) {

        return render(null, profile, null, null, summary, sections);

    }



    /**

     * Builds HTML from all tailored sections (one block per resume.md section).

     */

    public String render(

            User user,

            UserProfile profile,

            Job job,

            String persistedJobTitle,

            String summary,

            JsonNode sections) {

        String headerSectionText = extractHeaderSectionText(sections);

        CvHeaderParser.HeaderData headerData = CvHeaderParser.parse(headerSectionText, user, profile);



        String name = CvHeaderParser.resolveName(user, headerData);

        String headerPreamble = CvHeaderParser.buildPreambleHtml(headerData);



        StringBuilder body = new StringBuilder();

        boolean summaryRendered = false;



        if (sections != null && sections.isArray()) {

            for (JsonNode row : sections) {

                String nameSec = row.path("name").asText("").trim();

                if (nameSec.isBlank()) continue;

                String lower = nameSec.toLowerCase(Locale.ROOT);

                String rewritten = rewrittenText(row);



                if (lower.equals("header") || lower.equals("contact")) {

                    continue;

                }



                if (lower.equals("cv") || lower.equals("resume")) {

                    continue;

                }



                if (isSummarySection(lower)) {

                    String text = !isBlank(summary) ? summary.trim() : rewritten;

                    if (!text.isBlank()) {

                        body.append(sectionHeading(nameSec));

                        body.append("<div class=\"summary section-content\">")

                            .append(textToSummaryHtml(text)).append("</div></section>");

                        summaryRendered = true;

                    }

                    continue;

                }



                if (rewritten.isBlank()) continue;



                body.append(sectionHeading(nameSec));

                body.append("<div class=\"section-body section-content\">");

                body.append(formatSectionContent(nameSec, rewritten));

                body.append("</div></section>");

            }

        }



        if (!summaryRendered && !isBlank(summary)) {

            body.insert(0,

                sectionHeading("Professional Summary")

                    + "<div class=\"summary section-content\">"

                    + textToSummaryHtml(summary.trim()) + "</div></section>");

        }



        if (body.isEmpty() && !isBlank(summary)) {

            body.append(sectionHeading("Professional Summary"));

            body.append("<div class=\"summary section-content\">")

                .append(textToSummaryHtml(summary.trim())).append("</div></section>");

        }



        return template

            .replace("{{NAME}}", escape(name))

            .replace("{{HEADER_PREAMBLE}}", headerPreamble)

            .replace("{{SECTIONS_BODY}}", body.toString());

    }



    public String sectionsToMarkdown(JsonNode sections, String summary) {

        StringBuilder md = new StringBuilder();

        if (!isBlank(summary)) {

            md.append("## Professional Summary\n\n").append(summary.trim()).append("\n\n");

        }

        if (sections == null || !sections.isArray()) {

            return md.toString().trim();

        }

        for (JsonNode row : sections) {

            String name = row.path("name").asText("Section");

            String lower = name.toLowerCase(Locale.ROOT);

            if (lower.equals("header") || lower.equals("contact")) continue;

            if (lower.equals("cv") || lower.equals("resume")) continue;

            String rewritten = rewrittenText(row);

            if (rewritten.isBlank()) continue;

            if (isSummarySection(lower) && !isBlank(summary)) continue;

            md.append("## ").append(name).append("\n\n").append(rewritten.trim()).append("\n\n");

        }

        return md.toString().trim();

    }



    private static String extractHeaderSectionText(JsonNode sections) {

        if (sections == null || !sections.isArray()) {

            return "";

        }

        for (JsonNode row : sections) {

            String name = row.path("name").asText("").trim().toLowerCase(Locale.ROOT);

            if (name.equals("header") || name.equals("contact")) {

                String original = row.path("original").asText("").trim();

                if (!original.isBlank()) {

                    return original;

                }

                return rewrittenText(row);

            }

        }

        return "";

    }



    private String formatSectionContent(String sectionName, String body) {

        String lower = sectionName.toLowerCase(Locale.ROOT);

        if (lower.contains("experience") || lower.contains("employment")

            || lower.contains("leadership") || lower.contains("activit")) {

            return buildExperienceHtmlFromBody(body);

        }

        if (lower.contains("education")) {

            if (ExperienceSectionParser.hasRoleStructure(body)) {

                return buildExperienceHtmlFromBody(body);

            }

            return bodyToEducationHtml(body);

        }

        if (lower.contains("skill")) {

            return buildSkillsHtmlFromBody(body);

        }

        if (lower.contains("project")) {

            return buildProjectsHtml(body);

        }

        return bodyToHtmlBlock(body);

    }



    private static String rewrittenText(JsonNode row) {

        return row.path("rewritten").asText("").trim();

    }



    private static boolean isSummarySection(String lowerName) {

        return lowerName.contains("summary") || lowerName.equals("profile");

    }



    private static String sectionHeading(String name) {

        return "<section class=\"section\"><h2>" + escape(displayHeading(name)) + "</h2>";

    }



    private String buildExperienceHtmlFromBody(String body) {

        if (body.isBlank()) return "";

        StringBuilder html = new StringBuilder();

        for (String block : ExperienceSectionParser.splitIntoRoleBlocks(body)) {

            if (block.isBlank()) continue;

            html.append(formatExperienceEntry(ExperienceSectionParser.parseRoleBlock(block)));

        }

        if (!html.isEmpty()) {

            return html.toString();

        }

        return "<div class=\"experience-fallback\">" + bodyToHtmlBlock(body) + "</div>";

    }



    private String formatExperienceEntry(ExperienceSectionParser.ParsedRole role) {

        StringBuilder entry = new StringBuilder("<div class=\"entry experience-entry\">");

        entry.append("<table class=\"role-table\"><tr>");

        entry.append("<td class=\"role-title\">").append(escape(role.title())).append("</td>");

        entry.append("<td class=\"role-dates\">").append(escape(role.dates())).append("</td>");

        entry.append("</tr>");

        if (!role.company().isBlank() || !role.location().isBlank()) {

            entry.append("<tr><td class=\"role-org\">").append(escape(role.company())).append("</td>");

            entry.append("<td class=\"role-loc\">").append(escape(role.location())).append("</td></tr>");

        }

        entry.append("</table>");

        if (!role.bullets().isEmpty()) {

            entry.append("<ul class=\"experience-bullets\">");

            for (String bullet : role.bullets()) {

                entry.append("<li>").append(escape(normalizeBulletText(bullet))).append("</li>");

            }

            entry.append("</ul>");

        }

        entry.append("</div>");

        return entry.toString();

    }



    private static String buildSkillsHtmlFromBody(String body) {

        if (body.isBlank()) return "";

        StringBuilder html = new StringBuilder("<ul class=\"skill-list\">");

        boolean anyCategory = false;

        for (String line : expandSkillLines(body)) {

            String t = line.trim();

            if (t.isBlank()) continue;

            var cat = CATEGORY_LINE.matcher(t);

            if (cat.matches()) {

                anyCategory = true;

                html.append("<li class=\"skill-line\"><strong>")

                    .append(escape(cat.group(1))).append(":</strong> ")

                    .append(escape(cat.group(2).trim()))

                    .append("</li>");

            }

        }

        if (!anyCategory) {

            for (String line : body.split("\\r?\\n")) {

                String t = line.trim();

                if (t.isBlank()) continue;

                html.append("<li class=\"skill-line\">").append(escape(t)).append("</li>");

            }

        }

        html.append("</ul>");

        return html.toString();

    }



    private static List<String> expandSkillLines(String body) {

        List<String> lines = new ArrayList<>();

        for (String rawLine : body.split("\\r?\\n")) {

            String t = rawLine.trim();

            if (t.isBlank()) continue;

            if (t.toLowerCase(Locale.ROOT).contains("technical skills")

                && t.toLowerCase(Locale.ROOT).contains("soft skills")) {

                String[] parts = SKILL_CATEGORY_SPLIT.split(t);

                for (String part : parts) {

                    if (!part.isBlank()) {

                        lines.add(part.trim());

                    }

                }

            } else if (t.contains(" · ")) {

                for (String seg : t.split("\\s·\\s")) {

                    if (!seg.isBlank()) {

                        lines.add(seg.trim());

                    }

                }

            } else {

                lines.add(t);

            }

        }

        return lines;

    }



    private String buildProjectsHtml(String body) {

        List<ProjectsSectionParser.ParsedProject> projects = ProjectsSectionParser.parseEntries(body);

        if (projects.isEmpty()) {

            return bodyToHtmlBlock(body);

        }

        StringBuilder html = new StringBuilder();

        boolean any = false;

        for (ProjectsSectionParser.ParsedProject project : projects) {

            if (project.title().isBlank() && project.description().isBlank()) {

                continue;

            }

            any = true;

            html.append("<div class=\"entry project-entry\"><table class=\"role-table\"><tr>");

            html.append("<td class=\"role-title\">").append(escape(project.title()));

            if (project.techTags() != null && !project.techTags().isEmpty()) {

                html.append(" <span class=\"project-sep\">|</span> <em>")

                    .append(escape(String.join(", ", project.techTags())))

                    .append("</em>");

            }

            String href = safeHref(project.url());

            if (!href.isBlank()) {

                html.append(" <span class=\"project-sep\">|</span> <a class=\"project-link\" href=\"")

                    .append(escape(href)).append("\">")

                    .append(escape(projectLinkLabel(href)))

                    .append("</a>");

            }

            html.append("</td><td class=\"role-dates\">")

                .append(escape(project.location() == null ? "" : project.location()))

                .append("</td></tr></table>");

            if (project.description() != null && !project.description().isBlank()) {

                html.append(bodyToHtmlBlock(project.description()));

            }

            html.append("</div>");

        }

        if (!any) {

            return bodyToHtmlBlock(body);

        }

        return html.toString();

    }



    private static String projectLinkLabel(String url) {

        String lower = url.toLowerCase(Locale.ROOT);

        if (lower.contains("github.com")) return "GitHub";

        if (lower.contains("gitlab.com")) return "GitLab";

        if (lower.contains("bitbucket.org")) return "Bitbucket";

        return "Link";

    }



    private static String safeHref(String url) {

        if (url == null || url.isBlank()) return "";

        String u = url.trim();

        if (u.regionMatches(true, 0, "www.", 0, 4)) {

            u = "https://" + u;

        }

        String lower = u.toLowerCase(Locale.ROOT);

        if (lower.startsWith("https://") || lower.startsWith("http://")) {

            return u;

        }

        return "";

    }



    private static String bodyToEducationHtml(String body) {

        if (body == null || body.isBlank()) return "";

        StringBuilder sb = new StringBuilder();

        for (String line : body.split("\\r?\\n")) {

            String t = line.trim();

            if (t.isBlank()) continue;

            if (isBulletLine(t)) {

                sb.append("<div class=\"edu-entry\">")

                    .append(escape(normalizeBulletText(t)))

                    .append("</div>");

            } else {

                sb.append("<div class=\"edu-entry\"><span class=\"degree\">")

                    .append(escape(t))

                    .append("</span></div>");

            }

        }

        return sb.toString();

    }



    private static String bodyToHtmlBlock(String body) {

        if (body == null || body.isBlank()) return "";

        String trimmed = body.trim();

        if (trimmed.contains("\n")) {

            boolean hasBullets = false;

            for (String line : trimmed.split("\\r?\\n")) {

                if (isBulletLine(line.trim())) {

                    hasBullets = true;

                    break;

                }

            }

            if (hasBullets) {

                return "<ul>" + bulletsToHtml(trimmed) + "</ul>";

            }

            StringBuilder sb = new StringBuilder();

            for (String line : trimmed.split("\\r?\\n")) {

                String t = line.trim();

                if (t.isBlank()) continue;

                sb.append("<p class=\"summary\">").append(escape(t)).append("</p>");

            }

            return sb.toString();

        }

        return "<p class=\"summary\">" + escape(trimmed) + "</p>";

    }



    private static String displayHeading(String name) {

        if (name == null || name.isBlank()) return "Section";

        return name.replaceFirst("^#+\\s*", "").trim();

    }



    private static String bulletsToHtml(String text) {

        StringBuilder sb = new StringBuilder();

        for (String line : text.split("\\r?\\n")) {

            String t = line.trim();

            if (t.isBlank() || !isBulletLine(t)) continue;

            sb.append("<li>").append(escape(normalizeBulletText(t))).append("</li>");

        }

        return sb.toString();

    }



    private static boolean isBulletLine(String t) {

        return t.startsWith("•") || t.startsWith("-") || t.startsWith("*")

            || t.startsWith("▪") || t.startsWith("#");

    }



    static String normalizeBulletText(String line) {

        if (line == null) return "";

        return line.replaceFirst("^[\\s•▪\\-*#]+\\s*", "").trim();

    }



    private static String textToSummaryHtml(String summary) {

        if (summary == null || summary.isBlank()) return "";

        return "<p>" + escape(summary.trim()) + "</p>";

    }



    private static boolean isBlank(String s) {

        return s == null || s.isBlank();

    }



    static String escape(String s) {

        if (s == null) return "";

        StringBuilder out = new StringBuilder(s.length());

        for (int i = 0; i < s.length(); ) {

            int cp = s.codePointAt(i);

            i += Character.charCount(cp);

            switch (cp) {

                case '&' -> out.append("&amp;");

                case '<' -> out.append("&lt;");

                case '>' -> out.append("&gt;");

                case '"' -> out.append("&quot;");

                default -> {

                    if (cp == '\n' || cp == '\t' || cp >= 0x20) {

                        out.appendCodePoint(cp);

                    }

                }

            }

        }

        return out.toString();

    }

}


