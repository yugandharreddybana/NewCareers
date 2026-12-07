package com.careerops.dto;

import com.careerops.model.ProfileData;

import java.util.List;

/** Profile editor + CV import contracts (single profile). */
public final class ProfileEditorDtos {

    private ProfileEditorDtos() {}

    public record ProfileEditorResponse(
            ProfileData data,
            List<String> sectionOrder,
            String levelsFrom,
            String levelsTo,
            ProfileData.Workplace workplace,
            String activeCvFileName,
            String activeCvId,
            Long version,
            String[] targetRoles,
            String[] techStack,
            String[] workTypes,
            Integer salaryMin,
            Integer salaryMax,
            String salaryCurrency,
            String remotePolicy,
            String hybridOnsiteDays,
            String availability,
            Boolean sponsorshipRequired,
            Boolean openToRemote,
            String experienceLevel,
            String jobDomain,
            String goalLocation,
            Integer completenessScore
    ) {}

    public record ProfileEditorRequest(
            ProfileData data,
            List<String> sectionOrder,
            String levelsFrom,
            String levelsTo,
            ProfileData.Workplace workplace,
            String[] targetRoles,
            String[] techStack,
            String[] workTypes,
            Integer salaryMin,
            Integer salaryMax,
            String salaryCurrency,
            String remotePolicy,
            String hybridOnsiteDays,
            String availability,
            Boolean sponsorshipRequired,
            Boolean openToRemote,
            String experienceLevel,
            String jobDomain,
            String goalLocation
    ) {}

    public record SectionPatchRequest(
            String section,
            ProfileData data
    ) {}

    public record ImportedProfile(
            ProfileData.Basics basics,
            List<ImportedSkill> skills,
            List<ProfileData.LanguageItem> languages,
            List<ImportedExperience> experience,
            List<ImportedProject> projects,
            List<ImportedEducation> education,
            List<ImportedCertification> certifications,
            List<ImportedPublication> publications,
            List<ImportedReference> references,
            List<String> leftOut,
            ProfileData.Levels levels
    ) {}

    public record ImportedSkill(String name, boolean found) {}

    public record ImportedExperience(
            String role,
            String company,
            String location,
            String descriptor,
            Boolean volunteering,
            String bullets,
            List<String> skills,
            Integer startYear,
            Integer startMonth,
            Integer endYear,
            Integer endMonth,
            Boolean current,
            List<String> unverified
    ) {}

    public record ImportedProject(
            String name,
            String link,
            String bullets,
            List<String> skills,
            Integer startYear,
            Integer startMonth,
            Integer endYear,
            Integer endMonth,
            Boolean current,
            List<String> unverified
    ) {}

    public record ImportedEducation(
            String degree,
            String school,
            String notes,
            Integer startYear,
            Integer startMonth,
            Integer endYear,
            Integer endMonth,
            Boolean current,
            List<String> unverified
    ) {}

    public record ImportedCertification(
            String name,
            String issuer,
            Integer year,
            Integer month,
            Integer expiryYear,
            Integer expiryMonth,
            String credentialId,
            String link,
            List<String> unverified
    ) {}

    public record ImportedPublication(String citation, String link, List<String> unverified) {}

    public record ImportedReference(
            String name,
            String relation,
            String company,
            String email,
            String phone,
            List<String> unverified
    ) {}

    public record ImportStartResponse(
            String jobId,
            ImportedProfile profile,
            String readWith
    ) {}

    public record ImportApplyRequest(
            String mode,
            String levelsFrom,
            String levelsTo
    ) {}
}
