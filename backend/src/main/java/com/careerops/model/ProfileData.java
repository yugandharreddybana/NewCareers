package com.careerops.model;

import lombok.*;

import java.util.ArrayList;
import java.util.List;

/**
 * Rich single-profile editor payload (profile-parity). Stored as JSONB on user_profiles.profile_data.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProfileData {

    @Builder.Default
    private Basics basics = new Basics();

    private Photo photo;

    @Builder.Default
    private List<SkillItem> skills = new ArrayList<>();

    @Builder.Default
    private List<LanguageItem> languages = new ArrayList<>();

    @Builder.Default
    private List<ExperienceItem> experience = new ArrayList<>();

    @Builder.Default
    private List<ProjectItem> projects = new ArrayList<>();

    @Builder.Default
    private List<EducationItem> education = new ArrayList<>();

    @Builder.Default
    private List<CertificationItem> certifications = new ArrayList<>();

    @Builder.Default
    private List<PublicationItem> publications = new ArrayList<>();

    @Builder.Default
    private List<ReferenceItem> references = new ArrayList<>();

    @Builder.Default
    private List<CustomSection> customSections = new ArrayList<>();

    @Builder.Default
    private List<FactItem> facts = new ArrayList<>();

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class Basics {
        private String name;
        private String headline;
        private String email;
        private String phone;
        private String dob;
        private String website;
        private String address;
        private String city;
        private String country;
        private String linkedin;
        private String github;
        private String summary;
        @Builder.Default
        private boolean showAge = false;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class Photo {
        private String dataUrl;
        private String contentType;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class DateSpan {
        private Integer startYear;
        private Integer startMonth;
        private Integer endYear;
        private Integer endMonth;
        @Builder.Default
        private boolean current = false;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class SkillItem {
        private String id;
        private String name;
        @Builder.Default
        private String group = "";
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class LanguageItem {
        private String id;
        private String name;
        /** NATIVE, C2, C1, B2, B1, A2, A1 */
        private String level;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ExperienceItem {
        private String id;
        private String role;
        private String company;
        private String location;
        private String descriptor;
        @Builder.Default
        private boolean volunteering = false;
        private String bullets;
        @Builder.Default
        private List<String> skillIds = new ArrayList<>();
        private Integer startYear;
        private Integer startMonth;
        private Integer endYear;
        private Integer endMonth;
        @Builder.Default
        private boolean current = false;
        @Builder.Default
        private int sort = 0;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ProjectItem {
        private String id;
        private String name;
        private String link;
        private String bullets;
        @Builder.Default
        private List<String> skillIds = new ArrayList<>();
        private Integer startYear;
        private Integer startMonth;
        private Integer endYear;
        private Integer endMonth;
        @Builder.Default
        private boolean current = false;
        @Builder.Default
        private int sort = 0;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class EducationItem {
        private String id;
        private String degree;
        private String school;
        private String notes;
        private Integer startYear;
        private Integer startMonth;
        private Integer endYear;
        private Integer endMonth;
        @Builder.Default
        private boolean current = false;
        @Builder.Default
        private int sort = 0;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CertificationItem {
        private String id;
        private String name;
        private String issuer;
        private Integer year;
        private Integer month;
        private Integer expiryYear;
        private Integer expiryMonth;
        private String credentialId;
        private String link;
        @Builder.Default
        private boolean onResumes = true;
        @Builder.Default
        private int sort = 0;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class PublicationItem {
        private String id;
        private String citation;
        private String link;
        @Builder.Default
        private boolean onResumes = true;
        @Builder.Default
        private int sort = 0;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ReferenceItem {
        private String id;
        private String name;
        private String relation;
        private String company;
        private String email;
        private String phone;
        @Builder.Default
        private int sort = 0;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CustomItem {
        private String id;
        private String title;
        private String subtitle;
        private String details;
        private String link;
        private Integer startYear;
        private Integer startMonth;
        private Integer endYear;
        private Integer endMonth;
        @Builder.Default
        private boolean current = false;
        @Builder.Default
        private boolean onResumes = true;
        @Builder.Default
        private int sort = 0;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CustomSection {
        private String id;
        private String title;
        /** ENTRIES | LINES | INLINE */
        @Builder.Default
        private String format = "ENTRIES";
        /** WORK_EXPERIENCE | EDUCATION | EXTRA_ACTIVITIES */
        @Builder.Default
        private String countsAs = "EXTRA_ACTIVITIES";
        @Builder.Default
        private List<CustomItem> items = new ArrayList<>();
        @Builder.Default
        private int sort = 0;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class FactItem {
        private String id;
        private String text;
        @Builder.Default
        private int sort = 0;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class Workplace {
        private String mode;
        private String country;
        private String city;
        private Boolean openToRemote;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class Levels {
        private String from;
        private String to;
    }
}
