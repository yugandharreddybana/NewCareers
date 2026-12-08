package com.careerops.service;

import com.careerops.model.ProfileData;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class BaseResumePdfHtmlTest {

    @Test
    void buildDocument_includesNameTitlesAndPrintInkStyles() {
        ProfileData data = ProfileData.builder()
                .basics(ProfileData.Basics.builder()
                        .name("Yugandhar Reddy Bana")
                        .email("me@example.com")
                        .summary("Full stack engineer.")
                        .build())
                .experience(List.of(ProfileData.ExperienceItem.builder()
                        .role("Software Engineer")
                        .company("Incedo")
                        .bullets("• Shipped features\n• Mentored juniors")
                        .startYear(2021)
                        .startMonth(8)
                        .endYear(2024)
                        .endMonth(1)
                        .build()))
                .projects(List.of(ProfileData.ProjectItem.builder()
                        .name("ARIA (In Development)")
                        .build()))
                .education(List.of(ProfileData.EducationItem.builder()
                        .degree("B.Tech in Computer Science and Engineering")
                        .school("Example University")
                        .build()))
                .certifications(List.of(ProfileData.CertificationItem.builder()
                        .name("AWS Certified Cloud Practitioner")
                        .issuer("AWS")
                        .build()))
                .build();

        String html = BaseResumePdfHtml.buildDocument(data, List.of(
                "summary", "experience", "projects", "education", "certifications"));

        assertThat(html).contains("Yugandhar Reddy Bana");
        assertThat(html).contains("Software Engineer — Incedo");
        assertThat(html).contains("ARIA (In Development)");
        assertThat(html).contains("B.Tech in Computer Science and Engineering");
        assertThat(html).contains("AWS Certified Cloud Practitioner");
        assertThat(html).contains("color:#111827");
        assertThat(html).contains("<li>Shipped features</li>");
        assertThat(BaseResumePdfHtml.formatDateRange(2021, 8, 2024, 1, false))
                .isEqualTo("Aug 2021 – Jan 2024");
    }
}
