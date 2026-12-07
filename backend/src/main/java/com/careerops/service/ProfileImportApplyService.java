package com.careerops.service;

import com.careerops.dto.ProfileEditorDtos.*;
import com.careerops.model.ProfileData;
import com.careerops.model.ProfileData.*;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Applies an imported resume profile onto profile data (merge or replace). */
@Service
public class ProfileImportApplyService {

    public ProfileData apply(ProfileData existing, ImportedProfile imported, String mode) {
        boolean replace = "replace".equalsIgnoreCase(mode);
        ProfileData base = replace || existing == null ? empty() : existing;

        ProfileData.Basics basics = base.getBasics() != null ? base.getBasics() : new ProfileData.Basics();
        if (imported.basics() != null) {
            Basics src = imported.basics();
            if (nonBlank(src.getName())) basics.setName(src.getName());
            if (nonBlank(src.getHeadline())) basics.setHeadline(src.getHeadline());
            if (nonBlank(src.getEmail())) basics.setEmail(src.getEmail());
            if (nonBlank(src.getPhone())) basics.setPhone(src.getPhone());
            if (nonBlank(src.getDob())) basics.setDob(src.getDob());
            if (nonBlank(src.getWebsite())) basics.setWebsite(src.getWebsite());
            if (nonBlank(src.getAddress())) basics.setAddress(src.getAddress());
            if (nonBlank(src.getCity())) basics.setCity(src.getCity());
            if (nonBlank(src.getCountry())) basics.setCountry(src.getCountry());
            if (nonBlank(src.getLinkedin())) basics.setLinkedin(src.getLinkedin());
            if (nonBlank(src.getGithub())) basics.setGithub(src.getGithub());
            if (nonBlank(src.getSummary())) basics.setSummary(src.getSummary());
        }

        List<SkillItem> skills = replace ? new ArrayList<>() : new ArrayList<>(nullSafe(base.getSkills()));
        if (imported.skills() != null) {
            for (ImportedSkill s : imported.skills()) {
                if (!nonBlank(s.name())) continue;
                if (skills.stream().noneMatch(k -> same(k.getName(), s.name()))) {
                    skills.add(SkillItem.builder().id(id()).name(s.name().trim()).group("").build());
                }
            }
        }

        List<LanguageItem> languages = replace ? new ArrayList<>() : new ArrayList<>(nullSafe(base.getLanguages()));
        if (imported.languages() != null) {
            for (LanguageItem lang : imported.languages()) {
                if (!nonBlank(lang.getName())) continue;
                if (languages.stream().noneMatch(k -> same(k.getName(), lang.getName()))) {
                    languages.add(LanguageItem.builder()
                            .id(lang.getId() != null ? lang.getId() : id())
                            .name(lang.getName())
                            .level(lang.getLevel() != null ? lang.getLevel() : "B2")
                            .build());
                }
            }
        }

        List<ExperienceItem> experience = replace ? new ArrayList<>() : new ArrayList<>(nullSafe(base.getExperience()));
        if (imported.experience() != null) {
            int sort = experience.size();
            for (ImportedExperience e : imported.experience()) {
                experience.add(ExperienceItem.builder()
                        .id(id())
                        .role(nz(e.role()))
                        .company(nz(e.company()))
                        .location(nz(e.location()))
                        .descriptor(nz(e.descriptor()))
                        .volunteering(e.volunteering())
                        .bullets(nz(e.bullets()))
                        .skillIds(mapSkillIds(e.skills(), skills))
                        .startYear(e.startYear())
                        .startMonth(e.startMonth())
                        .endYear(e.endYear())
                        .endMonth(e.endMonth())
                        .current(e.current())
                        .sort(sort++)
                        .build());
            }
        }

        List<ProjectItem> projects = replace ? new ArrayList<>() : new ArrayList<>(nullSafe(base.getProjects()));
        if (imported.projects() != null) {
            int sort = projects.size();
            for (ImportedProject p : imported.projects()) {
                projects.add(ProjectItem.builder()
                        .id(id())
                        .name(nz(p.name()))
                        .link(nz(p.link()))
                        .bullets(nz(p.bullets()))
                        .skillIds(mapSkillIds(p.skills(), skills))
                        .startYear(p.startYear())
                        .startMonth(p.startMonth())
                        .endYear(p.endYear())
                        .endMonth(p.endMonth())
                        .current(p.current())
                        .sort(sort++)
                        .build());
            }
        }

        List<EducationItem> education = replace ? new ArrayList<>() : new ArrayList<>(nullSafe(base.getEducation()));
        if (imported.education() != null) {
            int sort = education.size();
            for (ImportedEducation ed : imported.education()) {
                education.add(EducationItem.builder()
                        .id(id())
                        .degree(nz(ed.degree()))
                        .school(nz(ed.school()))
                        .notes(nz(ed.notes()))
                        .startYear(ed.startYear())
                        .startMonth(ed.startMonth())
                        .endYear(ed.endYear())
                        .endMonth(ed.endMonth())
                        .current(ed.current())
                        .sort(sort++)
                        .build());
            }
        }

        List<CertificationItem> certifications = replace ? new ArrayList<>() : new ArrayList<>(nullSafe(base.getCertifications()));
        if (imported.certifications() != null) {
            for (ImportedCertification c : imported.certifications()) {
                certifications.add(CertificationItem.builder()
                        .id(id())
                        .name(nz(c.name()))
                        .issuer(nz(c.issuer()))
                        .year(c.year())
                        .month(c.month())
                        .expiryYear(c.expiryYear())
                        .expiryMonth(c.expiryMonth())
                        .credentialId(nz(c.credentialId()))
                        .link(nz(c.link()))
                        .onResumes(true)
                        .build());
            }
        }

        List<PublicationItem> publications = replace ? new ArrayList<>() : new ArrayList<>(nullSafe(base.getPublications()));
        if (imported.publications() != null) {
            for (ImportedPublication p : imported.publications()) {
                publications.add(PublicationItem.builder()
                        .id(id())
                        .citation(nz(p.citation()))
                        .link(nz(p.link()))
                        .onResumes(true)
                        .build());
            }
        }

        List<ReferenceItem> references = replace ? new ArrayList<>() : new ArrayList<>(nullSafe(base.getReferences()));
        if (imported.references() != null) {
            for (ImportedReference r : imported.references()) {
                references.add(ReferenceItem.builder()
                        .id(id())
                        .name(nz(r.name()))
                        .relation(nz(r.relation()))
                        .company(nz(r.company()))
                        .email(nz(r.email()))
                        .phone(nz(r.phone()))
                        .build());
            }
        }

        return ProfileData.builder()
                .basics(basics)
                .photo(base.getPhoto())
                .skills(skills)
                .languages(languages)
                .experience(experience)
                .projects(projects)
                .education(education)
                .certifications(certifications)
                .publications(publications)
                .references(references)
                .customSections(replace ? new ArrayList<>() : nullSafe(base.getCustomSections()))
                .facts(replace ? new ArrayList<>() : nullSafe(base.getFacts()))
                .build();
    }

    private static List<String> mapSkillIds(List<String> names, List<SkillItem> skills) {
        if (names == null) return List.of();
        List<String> ids = new ArrayList<>();
        for (String name : names) {
            skills.stream().filter(s -> same(s.getName(), name)).findFirst()
                    .ifPresent(s -> ids.add(s.getId()));
        }
        return ids;
    }

    private static ProfileData empty() {
        return ProfileData.builder().basics(new ProfileData.Basics()).build();
    }

    private static <T> List<T> nullSafe(List<T> list) {
        return list != null ? list : new ArrayList<>();
    }

    private static boolean nonBlank(String v) { return v != null && !v.isBlank(); }
    private static String nz(String v) { return v == null ? "" : v; }
    private static boolean same(String a, String b) {
        return a != null && b != null && a.trim().equalsIgnoreCase(b.trim());
    }
    private static String id() { return UUID.randomUUID().toString(); }
}
