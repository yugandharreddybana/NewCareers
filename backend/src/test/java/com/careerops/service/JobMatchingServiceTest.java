package com.careerops.service;

import com.careerops.model.Job;
import com.careerops.model.UserProfile;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertTrue;

@ExtendWith(MockitoExtension.class)
class JobMatchingServiceTest {

    @org.mockito.Mock
    private java.time.Clock clock;

    @InjectMocks
    private JobMatchingService service;

    private final JobMatchingService matcher = new JobMatchingService(Clock.systemUTC());

    @Test
    @DisplayName("topN — exact tech overlap filters and returns top jobs")
    void topN_exactOverlapGivesHighScore() {
        UserProfile profile = new UserProfile();
        profile.setTechStack(new String[]{"React", "TypeScript", "Node.js"});
        profile.setTargetRoles(new String[]{"Frontend Engineer"});

        Job job1 = Job.builder()
                .title("Senior Frontend Engineer")
                .description("React, TypeScript, Node.js developer needed")
                .location("Ireland")
                .build();
        Job job2 = Job.builder()
                .title("Backend Java")
                .description("Java Spring developer")
                .location("USA")
                .build();

        List<JobMatchingService.ScoredJob> matches = service.topN(List.of(job1, job2), profile, 5);

        assertThat(matches).hasSize(1);
        assertThat(matches.get(0).job().getTitle()).isEqualTo("Senior Frontend Engineer");
    }

    @Test
    @DisplayName("topN — Ireland-only listings excluded when profile has roles and stack")
    void topN_excludesLocationOnlyMatches() {
        UserProfile profile = new UserProfile();
        profile.setTechStack(new String[]{"React"});
        profile.setTargetRoles(new String[]{"Frontend Developer"});

        Job irelandOnly = Job.builder()
                .title("Retail Store Manager")
                .description("Customer service role in Dublin")
                .location("Dublin, Ireland")
                .build();
        Job relevant = Job.builder()
                .title("Frontend Developer")
                .description("React developer for product team")
                .location("Dublin, Ireland")
                .build();

        List<JobMatchingService.ScoredJob> matches =
                service.topN(List.of(irelandOnly, relevant), profile, 5);

        assertThat(matches).hasSize(1);
        assertThat(matches.get(0).job().getTitle()).isEqualTo("Frontend Developer");
    }

    @Test
    void dropsFamilyMismatchAndSeniorityGap() {
        UserProfile profile = new UserProfile();
        profile.setTargetRoles(new String[]{"Frontend Developer"});
        profile.setTechStack(new String[]{"React"});
        profile.setExperienceLevel("Entry");
        profile.setLocation("Dublin");

        Job job = new Job();
        job.setTitle("Staff Backend Engineer");
        job.setDescription("Java and Spring. Eight years required. Lead the platform team.");
        job.setLocation("Dublin");
        job.setCompany("Aer Lingus");

        assertTrue(matcher.topN(List.of(job), profile, 5).isEmpty());
    }

    @Test
    void experienceGateRejectsSeniorAndKeepsJuniorForEntryFrontend() {
        UserProfile profile = new UserProfile();
        profile.setTargetRoles(new String[]{"Frontend Developer"});
        profile.setTechStack(new String[]{"React"});
        profile.setExperienceLevel("Entry");

        Job senior = Job.builder()
                .title("Senior Frontend Developer")
                .description("Requires React. Senior engineers only.")
                .location("Dublin")
                .build();
        Job junior = Job.builder()
                .title("Junior Frontend Developer")
                .description("Requires React for a junior frontend role.")
                .location("Dublin")
                .build();

        assertTrue(matcher.topN(List.of(senior), profile, 5).isEmpty());
        assertThat(matcher.topN(List.of(junior), profile, 5)).isNotEmpty();
    }

    @Test
    void topN_keepsRoleMatchWhenTechStackIsEmpty() {
        UserProfile profile = new UserProfile();
        profile.setTargetRoles(new String[]{"Frontend Developer"});
        profile.setTechStack(null);
        profile.setExperienceLevel("Mid");
        profile.setLocation("Dublin");

        Job job = Job.builder()
                .title("Mid Frontend Developer")
                .company("Ryanair")
                .location("Dublin")
                .description("Mid Frontend Developer in Dublin. Build the product UI with the design team and ship the booking site for passengers across Ireland.")
                .build();

        assertThat(matcher.topN(List.of(job), profile, 5)).isNotEmpty();
    }
}
