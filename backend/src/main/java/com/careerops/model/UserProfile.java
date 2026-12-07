package com.careerops.model;

import com.careerops.persistence.FieldEncryptionListener;
import com.fasterxml.jackson.annotation.JsonIgnore;
import io.hypersistence.utils.hibernate.type.json.JsonType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.Type;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Section 10 - Task 105
 * Added: portfolioItems (JSONB), goal_title, goal_salary_min, goal_salary_max,
 *        goal_location, open_to_remote
 */
@Entity
@EntityListeners(FieldEncryptionListener.class)
@Table(name = "user_profiles", schema = "careerops",
       uniqueConstraints = @UniqueConstraint(columnNames = "user_id"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class UserProfile {

    public static final int DEFAULT_MIN_MATCH_PERCENT = 60;

    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Version
    @Builder.Default
    private Long version = 0L;

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @JsonIgnore
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", insertable = false, updatable = false)
    private User user;

    // ── Existing matching prefs ──────────────────────────────────────────

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "target_roles", columnDefinition = "text[]")
    private String[] targetRoles;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "tech_stack", columnDefinition = "text[]")
    private String[] techStack;

    private String location;

    @Column(name = "linkedin_url", length = 500)
    private String linkedInUrl;

    @Column(name = "github_url", length = 500)
    private String githubUrl;

    @Column(name = "website_url", length = 500)
    private String websiteUrl;

    @Column(name = "salary_min")     private Integer salaryMin;
    @Column(name = "salary_max")     private Integer salaryMax;
    @Builder.Default
    @Column(name = "salary_currency") private String salaryCurrency = "EUR";

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "sectors", columnDefinition = "text[]")
    private String[] sectors;

    @Column(name = "freshness_hours")   private Integer freshnessHours;
    @Column(name = "min_match_percent") private Integer minMatchPercent;
    @Column(name = "sponsorship_required") private Boolean sponsorshipRequired;
    private Boolean onboarded;

    @Column(name = "plan_tier")
    @Enumerated(EnumType.STRING)
    @Builder.Default
    private PlanTier planTier = PlanTier.FREE;

    // ── Section 10: Portfolio items (JSONB array) ────────────────────────

    /**
     * Each element: { id, title, url, description, techTags[] }
     * Stored as JSONB; managed via ProfileService portfolio CRUD.
     */
    @Type(JsonType.class)
    @Column(name = "portfolio_items", columnDefinition = "jsonb")
    @Builder.Default
    @jakarta.validation.Valid
    private List<PortfolioItem> portfolioItems = new ArrayList<>();

    // ── Section 10: Career Goal fields ──────────────────────────────────

    @Column(name = "goal_title") private String goalTitle;
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "work_types", columnDefinition = "text[]")
    private String[] workTypes;
    @Column(name = "goal_location") private String goalLocation;
    @Column(name = "open_to_remote")                private Boolean openToRemote;

    // ── Onboarding: experience & work preferences ───────────────────────

    @Column(name = "experience_level", length = 32)
    private String experienceLevel;

    @Type(JsonType.class)
    @Column(name = "work_experience", columnDefinition = "jsonb")
    @Builder.Default
    private List<WorkExperienceEntry> workExperience = new ArrayList<>();

    @Type(JsonType.class)
    @Column(name = "education", columnDefinition = "jsonb")
    @Builder.Default
    private List<EducationEntry> education = new ArrayList<>();

    @Column(name = "remote_policy", length = 32)
    private String remotePolicy;

    @Column(name = "hybrid_onsite_days", length = 64)
    private String hybridOnsiteDays;

    @Column(name = "availability", length = 64)
    private String availability;

    /** Career domain for permit analytics (TECH, HEALTHCARE, FINANCE, …). */
    @Column(name = "job_domain", length = 32)
    private String jobDomain;

    /** First onboarding job-delivery progress (stage, counts, message). */
    @Type(JsonType.class)
    @Column(name = "onboarding_delivery", columnDefinition = "jsonb")
    private com.fasterxml.jackson.databind.JsonNode onboardingDelivery;

    @Column(name = "updated_at") private Instant updatedAt;

    // ── Profile-parity rich profile fields (V139) ──────────────────────────

    @Column(name = "phone", length = 64)
    private String phone;

    @Column(name = "dob", length = 32)
    private String dob;

    @Column(name = "show_age")
    @Builder.Default
    private Boolean showAge = false;

    @Column(name = "street_address", length = 255)
    private String address;

    @Column(name = "city", length = 100)
    private String city;

    @Column(name = "country", length = 100)
    private String country;

    @Column(name = "summary", columnDefinition = "text")
    private String summary;

    @Type(JsonType.class)
    @Column(name = "profile_data", columnDefinition = "jsonb")
    private ProfileData profileData;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "section_order", columnDefinition = "text[]")
    private List<String> sectionOrder;

    @Column(name = "levels_from", length = 32)
    private String levelsFrom;

    @Column(name = "levels_to", length = 32)
    private String levelsTo;

    @Type(JsonType.class)
    @Column(name = "workplace", columnDefinition = "jsonb")
    private ProfileData.Workplace workplace;

    @Type(JsonType.class)
    @Column(name = "photo", columnDefinition = "jsonb")
    private ProfileData.Photo photo;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "languages", columnDefinition = "text[]")
    private String[] languages;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "certifications", columnDefinition = "text[]")
    private String[] certifications;

    @Type(JsonType.class)
    @Column(name = "publications", columnDefinition = "jsonb")
    @Builder.Default
    private List<PublicationEntry> publications = new ArrayList<>();

    @Type(JsonType.class)
    @Column(name = "references", columnDefinition = "jsonb")
    @Builder.Default
    private List<ReferenceEntry> references = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "facts", columnDefinition = "text[]")
    private String[] facts;

    @Type(JsonType.class)
    @Column(name = "custom_sections", columnDefinition = "jsonb")
    @Builder.Default
    private List<CustomSection> customSections = new ArrayList<>();

    @PrePersist
    void onPersist() {
        if (openToRemote == null) {
            openToRemote = true;
        }
        updatedAt = Instant.now();
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    // ── Embedded value object ────────────────────────────────────────────

    /**
     * Serialised as one element of the portfolio_items JSONB array.
     * Must be a plain serialisable class (no JPA annotations needed).
     */
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class PortfolioItem {
        private String       id;          // client-generated UUID string

        @jakarta.validation.constraints.NotBlank(message = "Title is required")
        @jakarta.validation.constraints.Size(max = 100, message = "Title cannot exceed 100 characters")
        private String       title;

        @jakarta.validation.constraints.Size(max = 255, message = "URL cannot exceed 255 characters")
        @org.hibernate.validator.constraints.URL(message = "Invalid URL format")
        private String       url;

        @jakarta.validation.constraints.Size(max = 1000, message = "Description cannot exceed 1000 characters")
        private String       description;

        private List<String> techTags;

        @jakarta.validation.constraints.Size(max = 100, message = "Location cannot exceed 100 characters")
        private String       location;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class WorkExperienceEntry {
        private String  jobTitle;
        private String  companyName;
        private String  startDate;
        private String  endDate;
        private boolean current;
        private String  description;
        private String  location;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class EducationEntry {
        private String schoolName;
        private String degree;
        private String degreeLevel;
        private String degreeTitle;
        private String fieldOfStudy;
        private String startYear;
        private String endYear;
        private String graduationYear;
        private String location;
        private String notes;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class PublicationEntry {
        private String citation;
        private String link;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ReferenceEntry {
        private String name;
        private String relation;
        private String company;
        private String email;
        private String phone;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CustomSection {
        private String id;
        private String title;
        private String format;
        private String countsAs;
        private List<CustomItem> items;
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
        private boolean current;
        private boolean onResumes;
    }
}

