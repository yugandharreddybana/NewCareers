package com.careerops.service;

import com.careerops.model.ProfileData;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Builds XHTML for the base-resume PDF export (OpenHTMLtoPDF).
 * Print palette: white paper, dark ink.
 */
public final class BaseResumePdfHtml {

    private static final List<String> DEFAULT_ORDER = List.of(
            "summary",
            "skills",
            "experience",
            "projects",
            "education",
            "certifications",
            "publications",
            "languages",
            "volunteering",
            "references");

    private BaseResumePdfHtml() {}

    public static String buildDocument(ProfileData data, List<String> sectionOrder) {
        ProfileData safe = data != null ? data : new ProfileData();
        ProfileData.Basics b = safe.getBasics() != null ? safe.getBasics() : new ProfileData.Basics();

        StringBuilder html = new StringBuilder();
        html.append("<!DOCTYPE html><html xmlns=\"http://www.w3.org/1999/xhtml\"><head><meta charset=\"UTF-8\"/>");
        html.append("<style>");
        html.append("body{font-family:Georgia,'Times New Roman',serif;margin:36px 48px;color:#374151;font-size:11.5pt;line-height:1.45;}");
        html.append("h1{font-size:20pt;margin:0 0 6px 0;color:#111827;text-align:center;text-transform:uppercase;letter-spacing:0.04em;}");
        html.append(".contact{text-align:center;font-size:10pt;color:#374151;margin:0 0 4px 0;}");
        html.append(".links{text-align:center;font-size:10pt;margin:0 0 18px 0;}");
        html.append(".links a{color:#111827;text-decoration:underline;}");
        html.append("h2{font-size:11pt;margin:16px 0 6px 0;padding:0 0 2px 0;color:#111827;text-transform:uppercase;");
        html.append("letter-spacing:0.06em;border-bottom:1px solid #111827;}");
        html.append("h3{font-size:11pt;margin:0;color:#111827;font-weight:700;}");
        html.append(".row{display:block;margin:0 0 2px 0;}");
        html.append(".meta{font-size:9.5pt;color:#4b5563;}");
        html.append("ul{margin:4px 0 10px 18px;padding:0;}");
        html.append("li{margin:0 0 3px 0;}");
        html.append("p{margin:4px 0 8px 0;}");
        html.append("</style></head><body>");

        html.append("<h1>").append(esc(nz(b.getName(), "Your Name"))).append("</h1>");

        String location = joinNonBlank(", ", b.getCity(), b.getCountry());
        String phone = joinNonBlank(" ", b.getPhoneCountryCode(), b.getPhoneNumber());
        List<String> contactBits = new ArrayList<>();
        if (!location.isBlank()) contactBits.add(esc(location));
        if (!phone.isBlank()) contactBits.add(esc(phone));
        if (notBlank(b.getEmail())) {
            contactBits.add("<a href=\"mailto:" + escAttr(b.getEmail().trim()) + "\">"
                    + esc(b.getEmail().trim()) + "</a>");
        }
        if (!contactBits.isEmpty()) {
            html.append("<p class=\"contact\">").append(String.join(" · ", contactBits)).append("</p>");
        }

        List<String> linkBits = new ArrayList<>();
        if (notBlank(b.getLinkedin())) {
            linkBits.add("<a href=\"" + escAttr(normalizeUrl(b.getLinkedin())) + "\">LinkedIn</a>");
        }
        if (notBlank(b.getGithub())) {
            linkBits.add("<a href=\"" + escAttr(normalizeUrl(b.getGithub())) + "\">GitHub</a>");
        }
        if (notBlank(b.getWebsite())) {
            linkBits.add("<a href=\"" + escAttr(normalizeUrl(b.getWebsite())) + "\">Portfolio</a>");
        }
        if (!linkBits.isEmpty()) {
            html.append("<p class=\"links\">").append(String.join(" · ", linkBits)).append("</p>");
        }

        List<String> order = resolveOrder(sectionOrder, safe);
        for (String sectionId : order) {
            appendSection(html, sectionId, safe);
        }

        html.append("</body></html>");
        return html.toString();
    }

    private static List<String> resolveOrder(List<String> sectionOrder, ProfileData data) {
        List<String> raw = sectionOrder != null && !sectionOrder.isEmpty()
                ? new ArrayList<>(sectionOrder)
                : new ArrayList<>(DEFAULT_ORDER);
        raw.removeIf(id -> "basics".equals(id) || "target".equals(id));
        if (data.getCustomSections() != null) {
            for (ProfileData.CustomSection custom : data.getCustomSections()) {
                if (custom == null || custom.getId() == null) continue;
                String key = "custom:" + custom.getId();
                if (!raw.contains(key)) raw.add(key);
            }
        }
        return raw;
    }

    private static void appendSection(StringBuilder html, String sectionId, ProfileData data) {
        if ("summary".equals(sectionId)) {
            ProfileData.Basics b = data.getBasics();
            if (b == null || !notBlank(b.getSummary())) return;
            html.append("<h2>Summary</h2>");
            html.append("<p>").append(escPreserveNewlines(b.getSummary().trim())).append("</p>");
            return;
        }
        if ("skills".equals(sectionId)) {
            List<ProfileData.SkillItem> skills = data.getSkills();
            if (skills == null || skills.isEmpty()) return;
            List<String> names = new ArrayList<>();
            for (ProfileData.SkillItem s : skills) {
                if (s != null && notBlank(s.getName())) names.add(esc(s.getName().trim()));
            }
            if (names.isEmpty()) return;
            html.append("<h2>Skills</h2>");
            html.append("<p>").append(String.join(" · ", names)).append("</p>");
            return;
        }
        if ("experience".equals(sectionId)) {
            appendExperience(html, data, false, "Experience");
            return;
        }
        if ("volunteering".equals(sectionId)) {
            appendExperience(html, data, true, "Volunteering");
            return;
        }
        if ("projects".equals(sectionId)) {
            List<ProfileData.ProjectItem> projects = data.getProjects();
            if (projects == null || projects.isEmpty()) return;
            html.append("<h2>Projects</h2>");
            for (ProfileData.ProjectItem p : projects) {
                if (p == null) continue;
                html.append("<div class=\"row\"><h3>").append(esc(nz(p.getName(), "Project"))).append("</h3>");
                if (notBlank(p.getLink())) {
                    html.append("<span class=\"meta\"><a href=\"")
                            .append(escAttr(normalizeUrl(p.getLink())))
                            .append("\">").append(esc(p.getLink().trim())).append("</a></span>");
                }
                html.append("</div>");
                appendBullets(html, p.getBullets());
            }
            return;
        }
        if ("education".equals(sectionId)) {
            List<ProfileData.EducationItem> education = data.getEducation();
            if (education == null || education.isEmpty()) return;
            html.append("<h2>Education</h2>");
            for (ProfileData.EducationItem e : education) {
                if (e == null) continue;
                String title = joinNonBlank(" — ", e.getDegree(), e.getSchool());
                html.append("<div class=\"row\"><h3>").append(esc(nz(title, "Education"))).append("</h3>");
                String dates = formatDateRange(e.getStartYear(), e.getStartMonth(), e.getEndYear(), e.getEndMonth(), e.isCurrent());
                if (!dates.isBlank()) {
                    html.append("<span class=\"meta\">").append(esc(dates)).append("</span>");
                }
                html.append("</div>");
                if (notBlank(e.getNotes())) {
                    html.append("<p class=\"meta\">").append(esc(e.getNotes().trim())).append("</p>");
                }
            }
            return;
        }
        if ("certifications".equals(sectionId)) {
            List<ProfileData.CertificationItem> certs = data.getCertifications();
            if (certs == null || certs.isEmpty()) return;
            html.append("<h2>Certifications</h2><ul>");
            for (ProfileData.CertificationItem c : certs) {
                if (c == null || !notBlank(c.getName())) continue;
                String suffix = joinNonBlank(" · ",
                        c.getIssuer(),
                        c.getYear() != null ? String.valueOf(c.getYear()) : "",
                        c.getCredentialId());
                html.append("<li><strong>").append(esc(c.getName().trim())).append("</strong>");
                if (!suffix.isBlank()) html.append(" — ").append(esc(suffix));
                html.append("</li>");
            }
            html.append("</ul>");
            return;
        }
        if ("languages".equals(sectionId)) {
            List<ProfileData.LanguageItem> languages = data.getLanguages();
            if (languages == null || languages.isEmpty()) return;
            List<String> parts = new ArrayList<>();
            for (ProfileData.LanguageItem l : languages) {
                if (l == null || !notBlank(l.getName())) continue;
                parts.add(esc(l.getName().trim()) + (notBlank(l.getLevel()) ? " (" + esc(l.getLevel()) + ")" : ""));
            }
            if (parts.isEmpty()) return;
            html.append("<h2>Languages</h2><p>").append(String.join(" · ", parts)).append("</p>");
            return;
        }
        if ("publications".equals(sectionId)) {
            List<ProfileData.PublicationItem> pubs = data.getPublications();
            if (pubs == null || pubs.isEmpty()) return;
            html.append("<h2>Publications</h2><ul>");
            for (ProfileData.PublicationItem p : pubs) {
                if (p == null || !notBlank(p.getCitation())) continue;
                html.append("<li>").append(esc(p.getCitation().trim())).append("</li>");
            }
            html.append("</ul>");
            return;
        }
        if ("references".equals(sectionId)) {
            List<ProfileData.ReferenceItem> refs = data.getReferences();
            if (refs == null || refs.isEmpty()) return;
            html.append("<h2>References</h2><ul>");
            for (ProfileData.ReferenceItem r : refs) {
                if (r == null) continue;
                String line = joinNonBlank(" · ", r.getName(), r.getRelation(), r.getCompany(), r.getEmail(), r.getPhone());
                if (line.isBlank()) continue;
                html.append("<li>").append(esc(line)).append("</li>");
            }
            html.append("</ul>");
            return;
        }
        if (sectionId != null && sectionId.startsWith("custom:")) {
            String customId = sectionId.substring("custom:".length());
            if (data.getCustomSections() == null) return;
            for (ProfileData.CustomSection custom : data.getCustomSections()) {
                if (custom == null || custom.getId() == null || !custom.getId().equals(customId)) continue;
                if (custom.getItems() == null || custom.getItems().isEmpty()) return;
                html.append("<h2>").append(esc(nz(custom.getTitle(), "Section"))).append("</h2>");
                for (ProfileData.CustomItem item : custom.getItems()) {
                    if (item == null) continue;
                    String title = joinNonBlank(" — ", item.getTitle(), item.getSubtitle());
                    if (!title.isBlank()) {
                        html.append("<h3>").append(esc(title)).append("</h3>");
                    }
                    if (notBlank(item.getDetails())) {
                        html.append("<p>").append(esc(item.getDetails().trim())).append("</p>");
                    }
                }
                return;
            }
        }
    }

    private static void appendExperience(
            StringBuilder html, ProfileData data, boolean volunteering, String heading) {
        List<ProfileData.ExperienceItem> experience = data.getExperience();
        if (experience == null || experience.isEmpty()) return;
        List<ProfileData.ExperienceItem> filtered = new ArrayList<>();
        for (ProfileData.ExperienceItem e : experience) {
            if (e == null) continue;
            if (e.isVolunteering() == volunteering) filtered.add(e);
        }
        if (filtered.isEmpty()) return;
        html.append("<h2>").append(esc(heading)).append("</h2>");
        for (ProfileData.ExperienceItem e : filtered) {
            String title = nz(e.getRole(), volunteering ? "Volunteer" : "Role");
            if (notBlank(e.getCompany())) title = title + " — " + e.getCompany().trim();
            html.append("<div class=\"row\"><h3>").append(esc(title)).append("</h3>");
            String meta = joinNonBlank(" · ",
                    formatDateRange(e.getStartYear(), e.getStartMonth(), e.getEndYear(), e.getEndMonth(), e.isCurrent()),
                    e.getLocation());
            if (!meta.isBlank()) {
                html.append("<span class=\"meta\">").append(esc(meta)).append("</span>");
            }
            html.append("</div>");
            if (notBlank(e.getDescriptor())) {
                html.append("<p class=\"meta\"><em>").append(esc(e.getDescriptor().trim())).append("</em></p>");
            }
            appendBullets(html, e.getBullets());
        }
    }

    private static void appendBullets(StringBuilder html, String raw) {
        List<String> bullets = splitBullets(raw);
        if (bullets.isEmpty()) return;
        html.append("<ul>");
        for (String line : bullets) {
            html.append("<li>").append(esc(line)).append("</li>");
        }
        html.append("</ul>");
    }

    static List<String> splitBullets(String raw) {
        List<String> out = new ArrayList<>();
        if (raw == null || raw.isBlank()) return out;
        for (String line : raw.split("\\r?\\n")) {
            String cleaned = line.replaceFirst("^[•\\-*▪►]\\s*", "").trim();
            if (!cleaned.isEmpty()) out.add(cleaned);
        }
        return out;
    }

    static String formatDateRange(
            Integer startYear, Integer startMonth, Integer endYear, Integer endMonth, boolean current) {
        String start = formatMonthYear(startYear, startMonth);
        String end = current ? "Present" : formatMonthYear(endYear, endMonth);
        if (start.isBlank() && end.isBlank()) return "";
        if (start.isBlank()) return end;
        if (end.isBlank()) return start;
        return start + " – " + end;
    }

    private static String formatMonthYear(Integer year, Integer month) {
        if (year == null) return "";
        if (month == null || month < 1 || month > 12) return String.valueOf(year);
        String[] months = {
            "Jan", "Feb", "Mar", "Apr", "May", "Jun",
            "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
        };
        return months[month - 1] + " " + year;
    }

    private static String normalizeUrl(String raw) {
        String v = raw == null ? "" : raw.trim();
        if (v.isEmpty()) return v;
        String lower = v.toLowerCase(Locale.ROOT);
        if (lower.startsWith("http://") || lower.startsWith("https://") || lower.startsWith("mailto:")) {
            return v;
        }
        return "https://" + v;
    }

    private static String joinNonBlank(String sep, String... parts) {
        List<String> bits = new ArrayList<>();
        if (parts != null) {
            for (String p : parts) {
                if (notBlank(p)) bits.add(p.trim());
            }
        }
        return String.join(sep, bits);
    }

    private static boolean notBlank(String s) {
        return s != null && !s.trim().isEmpty();
    }

    private static String nz(String value, String fallback) {
        return notBlank(value) ? value.trim() : fallback;
    }

    private static String escPreserveNewlines(String s) {
        return esc(s).replace("\n", "<br/>");
    }

    private static String esc(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    private static String escAttr(String s) {
        return esc(s).replace("\"", "&quot;");
    }
}
