package com.careerops.service;

import com.careerops.exception.ApiException;
import com.careerops.model.UserProfile;
import com.careerops.repository.UserJobRepository;
import com.careerops.repository.UserProfileRepository;
import com.careerops.service.sources.*;
import com.careerops.service.sources.company.CompanyCareerSource;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.PlatformTransactionManager;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JobDeliveryServiceIrishJobsTest {

    @Mock JobScrapeService scrape;
    @Mock DeduplicationService dedup;
    @Mock NvidiaService nvidia;
    @Mock SkillPromptLibrary prompts;
    @Mock UserProfileRepository profiles;
    @Mock UserJobRepository userJobs;
    @Mock com.careerops.repository.JobRepository jobs;
    @Mock CvService cvService;
    @Mock DailyLimitService limits;
    @Mock JobMatchingService matcher;
    @Mock EvaluationReportValidator evaluationValidator;
    @Mock ParallelJobEvaluationService parallelEval;
    @Mock AdzunaSource adzuna;
    @Mock IndeedRssSource indeed;
    @Mock IrishJobsSource irishJobs;
    @Mock JobsIeSource jobsIe;
    @Mock JobsIrelandSource jobsIreland;
    @Mock CompanyCareerSource companyPages;
    @Mock LinkedInPublicSource linkedInPublic;
    @Mock JobFetchSettings fetchSettings;
    @Mock CachedJobPoolService cachedJobPool;

    private JobDeliveryService delivery;

    private final UUID userId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        lenient().when(fetchSettings.maxAgeDays()).thenReturn(14);
        lenient().when(parallelEval.getEvalExecutor()).thenReturn(Runnable::run);
        delivery = new JobDeliveryService(
            scrape, dedup, nvidia, prompts, profiles, userJobs, jobs, cvService, limits, matcher,
            new ObjectMapper(), org.mockito.Mockito.mock(PlatformTransactionManager.class),
            evaluationValidator,
            org.mockito.Mockito.mock(StructuredJobEvaluationBuilder.class),
            org.mockito.Mockito.mock(EvaluationReportEnrichmentService.class),
            parallelEval,
            org.mockito.Mockito.mock(ProfileReadableFields.class),
            adzuna, indeed, irishJobs, jobsIe, jobsIreland, companyPages, linkedInPublic,
            fetchSettings, cachedJobPool);
    }

    @Test
    void deliverFromIrishJobs_readsPoolAndDoesNotCallIrishJobs() {
        UserProfile profile = onboardedProfile();
        when(profiles.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(limits.remaining(userId)).thenReturn(1);
        when(limits.getCount(userId)).thenReturn(0);
        when(limits.maxForUser(userId)).thenReturn(5);
        when(cachedJobPool.loadCandidates(profile, 500)).thenReturn(List.of());
        when(matcher.topN(any(), eq(profile), anyInt())).thenReturn(List.of());

        var summary = delivery.deliverFromIrishJobs(userId, 10);

        assertThat(summary.delivered()).isZero();
        verify(cachedJobPool).loadCandidates(profile, 500);
        verify(irishJobs, never()).fetch(any());
        verify(irishJobs, never()).hasBudget();
        verify(scrape, never()).fetchRaw(any());
    }

    @Test
    void deliverFromIrishJobs_noProfile_throwsBadRequest() {
        when(profiles.findByUserId(userId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> delivery.deliverFromIrishJobs(userId, 10))
            .isInstanceOf(ApiException.class)
            .satisfies(ex -> assertThat(((ApiException) ex).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    private UserProfile onboardedProfile() {
        UserProfile p = new UserProfile();
        p.setUserId(userId);
        p.setOnboarded(true);
        p.setTargetRoles(new String[]{"software engineer"});
        p.setTechStack(new String[]{"java"});
        p.setLocation("Dublin, Ireland");
        return p;
    }
}
