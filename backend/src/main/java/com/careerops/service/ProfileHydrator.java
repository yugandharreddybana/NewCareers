package com.careerops.service;

import com.careerops.model.ProfileData;
import com.careerops.model.ProfileData.*;
import com.careerops.model.User;
import com.careerops.model.UserProfile;
import com.careerops.model.UserProfile.EducationEntry;
import com.careerops.model.UserProfile.PortfolioItem;
import com.careerops.model.UserProfile.PublicationEntry;
import com.careerops.model.UserProfile.ReferenceEntry;
import com.careerops.model.UserProfile.WorkExperienceEntry;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Builds a profile-shaped payload from legacy UserProfile columns when profile_data is empty.
 */
@Component
public class ProfileHydrator {

    public ProfileData ensure(UserProfile profile, User user) {
        ProfileData data = profile.getProfileData();
        if (data != null && hasContent(data)) {
            mergeBasicsFromColumns(data, profile, user);
            return data;
        }
        ProfileData built = fromLegacy(profile, user);
        profile.setProfileData(built);
        return built;
    }

    public void syncLegacy(UserProfile profile, ProfileData data, User user) {
        profile.setProfileData(data);
        if (data.getBasics() != null) {
            Basics b = data.getBasics();
            if (nonBlank(b.getName()) && user != null) {
                user.setName(b.getName().trim());
            }
            profile.setGoalTitle(blankToNull(b.getHeadline()));
            profile.setPhoneCountryCode(blankToNull(b.getPhoneCountryCode()));
            profile.setPhoneNumber(blankToNull(b.getPhoneNumber()));
            profile.setAddress(blankToNull(b.getAddress()));
            profile.setCity(blankToNull(b.getCity()));
            profile.setCountry(blankToNull(b.getCountry()));
            profile.setLocation(formatLocation(b.getCity(), b.getCountry()));
            profile.setSummary(blankToNull(b.getSummary()));
            profile.setLinkedInUrl(blankToNull(b.getLinkedin()));
            profile.setGithubUrl(blankToNull(b.getGithub()));
            profile.setWebsiteUrl(blankToNull(b.getWebsite()));
        }
        if (data.getSkills() != null) {
            profile.setTechStack(data.getSkills().stream()
                    .map(SkillItem::getName)
                    .filter(this::nonBlank)
                    .map(String::trim)
                    .distinct()
                    .toArray(String[]::new));
        }
        if (data.getExperience() != null) {
            List<WorkExperienceEntry> work = new ArrayList<>();
            for (ExperienceItem e : data.getExperience()) {
                if (e.isVolunteering()) {
                    continue; // volunteering stays in profile_data only
                }
                work.add(WorkExperienceEntry.builder()
                        .jobTitle(nz(e.getRole()))
                        .companyName(nz(e.getCompany()))
                        .location(nz(e.getLocation()))
                        .description(nz(e.getBullets()))
                        .startDate(formatYm(e.getStartYear(), e.getStartMonth()))
                        .endDate(e.isCurrent() ? "" : formatYm(e.getEndYear(), e.getEndMonth()))
                        .current(e.isCurrent())
                        .build());
            }
            profile.setWorkExperience(work);
        }
        if (data.getEducation() != null) {
            List<EducationEntry> edu = new ArrayList<>();
            for (EducationItem e : data.getEducation()) {
                edu.add(EducationEntry.builder()
                        .schoolName(nz(e.getSchool()))
                        .degree(nz(e.getDegree()))
                        .degreeTitle(nz(e.getDegree()))
                        .fieldOfStudy("")
                        .notes(nz(e.getNotes()))
                        .startYear(e.getStartYear() == null ? "" : String.valueOf(e.getStartYear()))
                        .endYear(e.getEndYear() == null ? "" : String.valueOf(e.getEndYear()))
                        .graduationYear(e.getEndYear() == null ? "" : String.valueOf(e.getEndYear()))
                        .location("")
                        .build());
            }
            profile.setEducation(edu);
        }
        if (data.getProjects() != null) {
            List<PortfolioItem> projects = new ArrayList<>();
            for (ProjectItem p : data.getProjects()) {
                String title = nz(p.getName()).trim();
                if (title.isEmpty()) {
                    continue; // legacy PortfolioItem requires @NotBlank title; draft stays in profile_data
                }
                projects.add(PortfolioItem.builder()
                        .id(p.getId() != null ? p.getId() : UUID.randomUUID().toString())
                        .title(truncate(title, 100))
                        .url(sanitizeLegacyUrl(p.getLink()))
                        .description(truncate(nz(p.getBullets()), 1000))
                        .techTags(List.of())
                        .location("")
                        .build());
            }
            profile.setPortfolioItems(projects);
        }
        profile.setLanguages(languagesToArray(data.getLanguages()));
        profile.setCertifications(certNames(data.getCertifications()));
        if (data.getPublications() != null) {
            List<PublicationEntry> pubs = new ArrayList<>();
            for (PublicationItem p : data.getPublications()) {
                pubs.add(new PublicationEntry(p.getCitation(), p.getLink()));
            }
            profile.setPublications(pubs);
        }
        if (data.getReferences() != null) {
            List<ReferenceEntry> refs = new ArrayList<>();
            for (ReferenceItem r : data.getReferences()) {
                refs.add(new ReferenceEntry(r.getName(), r.getRelation(), r.getCompany(), r.getEmail(), r.getPhone()));
            }
            profile.setReferences(refs);
        }
        profile.setCustomSections(toCustomSections(data.getCustomSections()));
    }

    private boolean nonBlank(String v) {
        return v != null && !v.isBlank();
    }

    private static String blankToNull(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }

    private static String nz(String v) {
        return v == null ? "" : v;
    }

    private static String truncate(String v, int max) {
        if (v == null || v.length() <= max) return v;
        return v.substring(0, max);
    }

    private static String formatLocation(String city, String country) {
        String c = blankToNull(city);
        String co = blankToNull(country);
        if (c != null && co != null) return c + ", " + co;
        return c != null ? c : co;
    }

    private static String sanitizeLegacyUrl(String raw) {
        String t = blankToNull(raw);
        if (t == null) return null;
        if (!t.startsWith("http://") && !t.startsWith("https://")) {
            t = "https://" + t;
        }
        if (t.length() > 255) return null;
        try {
            java.net.URI uri = java.net.URI.create(t);
            return uri.getHost() != null ? t : null;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static String formatYm(Integer year, Integer month) {
        if (year == null) return "";
        if (month == null) return String.valueOf(year);
        return String.format("%04d-%02d", year, month);
    }

    private static String[] languagesToArray(List<LanguageItem> languages) {
        if (languages == null) return null;
        return languages.stream()
                .map(LanguageItem::getName)
                .filter(n -> n != null && !n.isBlank())
                .toArray(String[]::new);
    }

    private static String[] certNames(List<CertificationItem> certifications) {
        if (certifications == null) return null;
        return certifications.stream()
                .map(CertificationItem::getName)
                .filter(n -> n != null && !n.isBlank())
                .toArray(String[]::new);
    }

    private List<UserProfile.CustomSection> toCustomSections(List<CustomSection> sections) {
        if (sections == null) return null;
        List<UserProfile.CustomSection> result = new ArrayList<>();
        for (CustomSection cs : sections) {
            List<UserProfile.CustomItem> items = new ArrayList<>();
            if (cs.getItems() != null) {
                for (CustomItem ci : cs.getItems()) {
                    items.add(new UserProfile.CustomItem(
                            ci.getId(), ci.getTitle(), ci.getSubtitle(), ci.getDetails(), ci.getLink(),
                            ci.getStartYear(), ci.getStartMonth(), ci.getEndYear(), ci.getEndMonth(),
                            ci.isCurrent(), ci.isOnResumes()));
                }
            }
            result.add(new UserProfile.CustomSection(cs.getId(), cs.getTitle(), cs.getFormat(), cs.getCountsAs(), items));
        }
        return result;
    }

    private boolean hasContent(ProfileData data) {
        boolean hasBasics = data.getBasics() != null &&
                (data.getBasics().getName() != null ||
                 data.getBasics().getHeadline() != null ||
                 data.getBasics().getEmail() != null ||
                 data.getBasics().getSummary() != null);
        return hasBasics
                || (data.getSkills() != null && !data.getSkills().isEmpty())
                || (data.getExperience() != null && !data.getExperience().isEmpty())
                || (data.getProjects() != null && !data.getProjects().isEmpty())
                || (data.getEducation() != null && !data.getEducation().isEmpty())
                || (data.getCertifications() != null && !data.getCertifications().isEmpty())
                || (data.getPublications() != null && !data.getPublications().isEmpty())
                || (data.getReferences() != null && !data.getReferences().isEmpty())
                || (data.getLanguages() != null && !data.getLanguages().isEmpty())
                || (data.getCustomSections() != null && !data.getCustomSections().isEmpty());
    }

    public void mergeBasicsFromColumns(ProfileData data, UserProfile profile, User user) {
        Basics b = data.getBasics() != null ? data.getBasics() : new Basics();
        if (b.getName() == null) b.setName(user.getName());
        if (b.getHeadline() == null) b.setHeadline(profile.getGoalTitle());
        if (b.getEmail() == null) b.setEmail(user.getEmail());
        if (b.getPhoneCountryCode() == null) b.setPhoneCountryCode(profile.getPhoneCountryCode());
        if (b.getPhoneNumber() == null) b.setPhoneNumber(profile.getPhoneNumber());
        if (b.getWebsite() == null) b.setWebsite(profile.getWebsiteUrl());
        if (b.getAddress() == null) b.setAddress(profile.getAddress());
        if (b.getCity() == null) b.setCity(profile.getCity());
        if (b.getCountry() == null) b.setCountry(profile.getCountry());
        if (b.getLinkedin() == null) b.setLinkedin(profile.getLinkedInUrl());
        if (b.getGithub() == null) b.setGithub(profile.getGithubUrl());
        if (b.getSummary() == null) b.setSummary(profile.getSummary());
        data.setBasics(b);
    }

    private ProfileData fromLegacy(UserProfile profile, User user) {
        ProfileData data = new ProfileData();
        data.setBasics(basics(profile, user));
        data.setSkills(skills(profile));
        data.setLanguages(languages(profile));
        data.setExperience(experience(profile));
        data.setProjects(projects(profile));
        data.setEducation(education(profile));
        data.setCertifications(certifications(profile));
        data.setPublications(publications(profile));
        data.setReferences(references(profile));
        data.setCustomSections(customSections(profile));
        return data;
    }

    private Basics basics(UserProfile profile, User user) {
        Basics b = new Basics();
        b.setName(user.getName());
        b.setHeadline(profile.getGoalTitle());
        b.setEmail(user.getEmail());
        b.setPhoneCountryCode(profile.getPhoneCountryCode());
        b.setPhoneNumber(profile.getPhoneNumber());
        b.setWebsite(profile.getWebsiteUrl());
        b.setAddress(profile.getAddress());
        b.setCity(profile.getCity());
        b.setCountry(profile.getCountry());
        b.setLinkedin(profile.getLinkedInUrl());
        b.setGithub(profile.getGithubUrl());
        b.setSummary(profile.getSummary());
        return b;
    }

    private List<SkillItem> skills(UserProfile profile) {
        List<SkillItem> skills = new ArrayList<>();
        if (profile.getTechStack() != null) {
            for (String s : profile.getTechStack()) {
                skills.add(new SkillItem(java.util.UUID.randomUUID().toString(), s, ""));
            }
        }
        return skills;
    }

    private List<LanguageItem> languages(UserProfile profile) {
        List<LanguageItem> languages = new ArrayList<>();
        if (profile.getLanguages() != null) {
            for (String s : profile.getLanguages()) {
                languages.add(new LanguageItem(java.util.UUID.randomUUID().toString(), s, "B2"));
            }
        }
        return languages;
    }

    private List<ExperienceItem> experience(UserProfile profile) {
        List<ExperienceItem> items = new ArrayList<>();
        if (profile.getWorkExperience() != null) {
            int i = 0;
            for (com.careerops.model.UserProfile.WorkExperienceEntry we : profile.getWorkExperience()) {
                ExperienceItem item = new ExperienceItem();
                item.setId(java.util.UUID.randomUUID().toString());
                item.setRole(we.getJobTitle());
                item.setCompany(we.getCompanyName());
                item.setLocation(we.getLocation());
                item.setDescriptor("");
                item.setVolunteering(false);
                item.setBullets(we.getDescription());
                item.setSkillIds(new ArrayList<>());
                item.setStartYear(parseYear(we.getStartDate()));
                item.setStartMonth(parseMonth(we.getStartDate()));
                item.setEndYear(parseYear(we.getEndDate()));
                item.setEndMonth(parseMonth(we.getEndDate()));
                item.setCurrent(we.isCurrent());
                item.setSort(i++);
                items.add(item);
            }
        }
        return items;
    }

    private List<ProjectItem> projects(UserProfile profile) {
        List<ProjectItem> items = new ArrayList<>();
        if (profile.getPortfolioItems() != null) {
            int i = 0;
            for (PortfolioItem p : profile.getPortfolioItems()) {
                ProjectItem item = new ProjectItem();
                item.setId(p.getId() != null ? p.getId() : java.util.UUID.randomUUID().toString());
                item.setName(nz(p.getTitle()));
                item.setLink(nz(p.getUrl()));
                item.setBullets(nz(p.getDescription()));
                item.setSkillIds(new ArrayList<>());
                item.setSort(i++);
                items.add(item);
            }
        }
        return items;
    }

    private List<EducationItem> education(UserProfile profile) {
        List<EducationItem> items = new ArrayList<>();
        if (profile.getEducation() != null) {
            int i = 0;
            for (com.careerops.model.UserProfile.EducationEntry e : profile.getEducation()) {
                EducationItem item = new EducationItem();
                item.setId(java.util.UUID.randomUUID().toString());
                item.setDegree(e.getDegree());
                item.setSchool(e.getSchoolName());
                item.setNotes(e.getNotes());
                item.setStartYear(parseYear(e.getStartYear()));
                item.setStartMonth(null);
                item.setEndYear(parseYear(e.getEndYear()));
                item.setEndMonth(null);
                item.setCurrent(false);
                item.setSort(i++);
                items.add(item);
            }
        }
        return items;
    }

    private List<CertificationItem> certifications(UserProfile profile) {
        List<CertificationItem> items = new ArrayList<>();
        if (profile.getCertifications() != null) {
            int i = 0;
            for (String c : profile.getCertifications()) {
                CertificationItem item = new CertificationItem();
                item.setId(java.util.UUID.randomUUID().toString());
                item.setName(c);
                item.setIssuer("");
                item.setYear(null);
                item.setMonth(null);
                item.setExpiryYear(null);
                item.setExpiryMonth(null);
                item.setCredentialId("");
                item.setLink("");
                item.setOnResumes(true);
                item.setSort(i++);
                items.add(item);
            }
        }
        return items;
    }

    private List<PublicationItem> publications(UserProfile profile) {
        List<PublicationItem> items = new ArrayList<>();
        if (profile.getPublications() != null) {
            int i = 0;
            for (com.careerops.model.UserProfile.PublicationEntry p : profile.getPublications()) {
                PublicationItem item = new PublicationItem();
                item.setId(java.util.UUID.randomUUID().toString());
                item.setCitation(p.getCitation());
                item.setLink(p.getLink());
                item.setOnResumes(true);
                item.setSort(i++);
                items.add(item);
            }
        }
        return items;
    }

    private List<ReferenceItem> references(UserProfile profile) {
        List<ReferenceItem> items = new ArrayList<>();
        if (profile.getReferences() != null) {
            int i = 0;
            for (com.careerops.model.UserProfile.ReferenceEntry r : profile.getReferences()) {
                ReferenceItem item = new ReferenceItem();
                item.setId(java.util.UUID.randomUUID().toString());
                item.setName(r.getName());
                item.setRelation(r.getRelation());
                item.setCompany(r.getCompany());
                item.setEmail(r.getEmail());
                item.setPhone(r.getPhone());
                item.setSort(i++);
                items.add(item);
            }
        }
        return items;
    }

    private List<CustomSection> customSections(UserProfile profile) {
        List<CustomSection> items = new ArrayList<>();
        if (profile.getCustomSections() != null) {
            int i = 0;
            for (com.careerops.model.UserProfile.CustomSection cs : profile.getCustomSections()) {
                CustomSection section = new CustomSection();
                section.setId(java.util.UUID.randomUUID().toString());
                section.setTitle(cs.getTitle());
                section.setFormat(cs.getFormat());
                section.setCountsAs(cs.getCountsAs());
                section.setItems(items(cs.getItems()));
                section.setSort(i++);
                items.add(section);
            }
        }
        return items;
    }

    private List<ProfileData.CustomItem> items(List<UserProfile.CustomItem> items) {
        List<ProfileData.CustomItem> result = new ArrayList<>();
        if (items != null) {
            int i = 0;
            for (com.careerops.model.UserProfile.CustomItem item : items) {
                ProfileData.CustomItem ci = new ProfileData.CustomItem();
                ci.setId(java.util.UUID.randomUUID().toString());
                ci.setTitle(item.getTitle());
                ci.setSubtitle(item.getSubtitle());
                ci.setDetails(item.getDetails());
                ci.setLink(item.getLink());
                ci.setStartYear(item.getStartYear());
                ci.setStartMonth(item.getStartMonth());
                ci.setEndYear(item.getEndYear());
                ci.setEndMonth(item.getEndMonth());
                ci.setCurrent(item.isCurrent());
                ci.setOnResumes(item.isOnResumes());
                ci.setSort(i++);
                result.add(ci);
            }
        }
        return result;
    }

    private Integer parseYear(String date) {
        if (date == null || date.isBlank()) return null;
        String digits = date.trim().replaceAll("[^0-9].*", "");
        if (digits.length() >= 4) {
            try { return Integer.parseInt(digits.substring(0, 4)); } catch (NumberFormatException ignored) {}
        }
        return null;
    }

    private Integer parseMonth(String date) {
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
