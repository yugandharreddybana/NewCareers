package com.careerops.service;

import com.careerops.model.Job;
import com.careerops.model.UserJob;
import com.careerops.model.UserProfile;
import com.careerops.repository.JobRepository;
import com.careerops.repository.UserJobRepository;
import com.careerops.repository.UserProfileRepository;
import com.careerops.service.sources.*;
import com.careerops.service.sources.company.CompanyCareerSource;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;
import org.springframework.transaction.TransactionDefinition;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JobDeliveryServiceFetchScoreTest {

    @Mock JobScrapeService scrape;
    @Mock DeduplicationService dedup;
    @Mock NvidiaService nvidia;
    @Mock SkillPromptLibrary prompts;
    @Mock UserProfileRepository profiles;
    @Mock UserJobRepository userJobs;
    @Mock JobRepository jobs;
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
    private final ObjectMapper mapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        PlatformTransactionManager txManager = new AbstractPlatformTransactionManager() {
            @Override
            protected Object doGetTransaction() {
                return new Object();
            }

            @Override
            protected void doBegin(Object transaction, TransactionDefinition definition) {}

            @Override
            protected void doCommit(DefaultTransactionStatus status) {}

            @Override
            protected void doRollback(DefaultTransactionStatus status) {}
        };

        lenient().when(fetchSettings.maxAgeDays()).thenReturn(14);
        lenient().when(fetchSettings.batchSize()).thenReturn(10);
        lenient().when(parallelEval.getEvalExecutor()).thenReturn(Runnable::run);

        delivery = new JobDeliveryService(
            scrape, dedup, nvidia, prompts, profiles, userJobs, jobs, cvService, limits, matcher,
            mapper, txManager,
            evaluationValidator,
            org.mockito.Mockito.mock(StructuredJobEvaluationBuilder.class),
            org.mockito.Mockito.mock(EvaluationReportEnrichmentService.class),
            parallelEval,
            org.mockito.Mockito.mock(ProfileReadableFields.class),
            adzuna, indeed, irishJobs, jobsIe, jobsIreland, companyPages, linkedInPublic,
            fetchSettings, cachedJobPool);
        ReflectionTestUtils.setField(delivery, "preRankPool", 25);
    }

    @Test
    void deliver_assignsFromPoolAndScrapeReceivesNoCalls() {
        UserProfile profile = onboardedProfile();
        Job job = sampleJob("Backend Engineer", "Acme Corp");
        when(profiles.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(limits.remaining(userId)).thenReturn(2);
        when(limits.getCount(userId)).thenReturn(0);
        when(limits.maxForUser(userId)).thenReturn(5);
        when(cachedJobPool.loadCandidates(profile, 500)).thenReturn(List.of(job));
        when(matcher.topN(any(), eq(profile), eq(1))).thenReturn(List.of(
            new JobMatchingService.ScoredJob(job, 72, List.of("Java"), List.of())));
        when(userJobs.findByUserIdAndJobId(eq(userId), any())).thenReturn(Optional.empty());
        when(userJobs.findRowIdByUserIdAndJobIdIncludingDeleted(eq(userId), any()))
            .thenReturn(Optional.empty());
        when(userJobs.save(any(UserJob.class))).thenAnswer(inv -> inv.getArgument(0));

        var summary = delivery.deliver(userId, 5);

        org.mockito.Mockito.verifyNoInteractions(scrape);
        assertThat(summary.delivered()).isEqualTo(1);
        verify(cachedJobPool).loadCandidates(profile, 500);
    }

    @Test
    void fetchAndStoreOnly_persistsHeuristicScoreBreakdown() {
        UserProfile profile = onboardedProfile();
        Job job = sampleJob("Backend Engineer", "Acme Corp");
        when(profiles.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(limits.remaining(userId)).thenReturn(2);
        when(cachedJobPool.loadCandidates(profile, 500)).thenReturn(List.of(job));
        when(matcher.topN(any(), eq(profile), eq(1)))
            .thenReturn(List.of(new JobMatchingService.ScoredJob(job, 72, List.of("Java"), List.of())));
        when(userJobs.findByUserIdAndJobId(userId, job.getId())).thenReturn(Optional.empty());
        when(userJobs.findRowIdByUserIdAndJobIdIncludingDeleted(userId, job.getId()))
            .thenReturn(Optional.empty());

        ArgumentCaptor<UserJob> saved = ArgumentCaptor.forClass(UserJob.class);
        when(userJobs.save(saved.capture())).thenAnswer(inv -> inv.getArgument(0));

        delivery.fetchAndStoreOnly(userId);

        assertHeuristicBreakdown(saved.getValue().getScoreBreakdown(), 72);
        assertThat(saved.getValue().getMatchPercent()).isEqualTo(72);
        verify(scrape, never()).fetchRaw(any());
        verify(limits, never()).increment(any(), any(Integer.class));
    }

    @Test
    void scoreStoredJobs_runsEvaluateDeepAndIncrementsDailyLimit() {
        UserProfile profile = onboardedProfile();
        Job job = sampleJob("Data Engineer", "Beta Ltd");
        UserJob uj = UserJob.builder()
            .userId(userId)
            .jobId(job.getId())
            .matchPercent(65)
            .build();

        ObjectNode breakdown = mapper.createObjectNode();
        breakdown.put("matchPercent", 88);
        breakdown.put("overallScore", 88);

        when(profiles.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(limits.remaining(userId)).thenReturn(5);
        when(userJobs.findUnscoredByUserId(eq(userId), any(Pageable.class))).thenReturn(List.of(uj));
        when(jobs.findById(job.getId())).thenReturn(Optional.of(job));
        when(parallelEval.evaluateDeep(any(), eq(profile), eq(userId), eq("nightly_score")))
            .thenReturn(new ParallelJobEvaluationService.ScoredResult(job, breakdown, 88));
        when(userJobs.save(uj)).thenReturn(uj);

        delivery.scoreStoredJobs(userId, 10);

        assertThat(uj.getScoreBreakdown()).isEqualTo(breakdown);
        assertThat(uj.getMatchPercent()).isEqualTo(88);
        verify(limits).increment(userId, 1);
    }

    @Test
    void assignFromPool_persistsScoreAsMatchPercentAndSkipsBelowMin() {
        UserProfile profile = onboardedProfile();
        Job keep = sampleJob("Backend Engineer", "Acme Corp");
        Job low = sampleJob("Intern", "Other");
        when(profiles.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(limits.remaining(userId)).thenReturn(2);
        when(cachedJobPool.loadCandidates(profile, 500)).thenReturn(List.of(keep, low));
        when(matcher.topN(any(), eq(profile), eq(2))).thenReturn(List.of(
            new JobMatchingService.ScoredJob(low, 10, List.of(), List.of()),
            new JobMatchingService.ScoredJob(keep, 72, List.of("Java"), List.of())));
        when(userJobs.findByUserIdAndJobId(eq(userId), any())).thenReturn(Optional.empty());
        when(userJobs.findRowIdByUserIdAndJobIdIncludingDeleted(eq(userId), any()))
            .thenReturn(Optional.empty());

        ArgumentCaptor<UserJob> saved = ArgumentCaptor.forClass(UserJob.class);
        when(userJobs.save(saved.capture())).thenAnswer(inv -> inv.getArgument(0));

        int stored = delivery.assignFromPool(userId);

        assertThat(stored).isEqualTo(1);
        assertThat(saved.getAllValues()).hasSize(1);
        assertThat(saved.getValue().getMatchPercent()).isEqualTo(72);
        assertThat(saved.getValue().getJobId()).isEqualTo(keep.getId());
        assertHeuristicBreakdown(saved.getValue().getScoreBreakdown(), 72);
        verify(cachedJobPool).loadCandidates(profile, 500);
        org.mockito.Mockito.verifyNoInteractions(parallelEval);
        verify(scrape, never()).fetchRaw(any());
    }

    @Test
    void assignFromPool_insertsLowerRankedJobWhenHigherRankedMissesMinimum() {
        UserProfile profile = onboardedProfile();
        Job belowMin = sampleJob("Intern", "Other");
        Job qualifying = sampleJob("Backend Engineer", "Acme Corp");
        List<Job> pool = List.of(belowMin, qualifying);
        when(profiles.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(limits.remaining(userId)).thenReturn(1);
        when(cachedJobPool.loadCandidates(profile, 500)).thenReturn(pool);
        when(matcher.topN(any(), eq(profile), anyInt())).thenAnswer(inv -> {
            int limit = inv.getArgument(2);
            JobMatchingService.ScoredJob low =
                new JobMatchingService.ScoredJob(belowMin, 10, List.of(), List.of());
            if (limit < pool.size()) {
                return List.of(low);
            }
            return List.of(low, new JobMatchingService.ScoredJob(qualifying, 72, List.of("Java"), List.of()));
        });
        when(userJobs.findByUserIdAndJobId(eq(userId), any())).thenReturn(Optional.empty());
        when(userJobs.findRowIdByUserIdAndJobIdIncludingDeleted(eq(userId), any()))
            .thenReturn(Optional.empty());

        ArgumentCaptor<UserJob> saved = ArgumentCaptor.forClass(UserJob.class);
        when(userJobs.save(saved.capture())).thenAnswer(inv -> inv.getArgument(0));

        int stored = delivery.assignFromPool(userId);

        assertThat(stored).isEqualTo(1);
        assertThat(saved.getAllValues()).hasSize(1);
        assertThat(saved.getValue().getJobId()).isEqualTo(qualifying.getId());
        assertThat(saved.getValue().getMatchPercent()).isEqualTo(72);
        verify(matcher).topN(eq(pool), eq(profile), eq(pool.size()));
        org.mockito.Mockito.verifyNoInteractions(parallelEval);
    }

    @Test
    void assignFromPool_returnsZeroWhenNothingRemaining() {
        UserProfile profile = onboardedProfile();
        when(profiles.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(limits.remaining(userId)).thenReturn(0);

        assertThat(delivery.assignFromPool(userId)).isZero();
        verify(cachedJobPool, never()).loadCandidates(any(), anyInt());
        org.mockito.Mockito.verifyNoInteractions(parallelEval);
    }

    @Test
    void deliver_countOne_insertsExactlyOneAndDoesNotScrape() {
        UserProfile profile = onboardedProfile();
        Job first = sampleJob("Backend Engineer", "Acme Corp");
        Job second = sampleJob("Platform Engineer", "Beta Ltd");
        List<Job> pool = List.of(first, second);
        when(profiles.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(limits.remaining(userId)).thenReturn(10);
        when(limits.getCount(userId)).thenReturn(0);
        when(limits.maxForUser(userId)).thenReturn(20);
        when(cachedJobPool.loadCandidates(profile, 500)).thenReturn(pool);
        when(matcher.topN(any(), eq(profile), eq(pool.size()))).thenReturn(List.of(
            new JobMatchingService.ScoredJob(first, 80, List.of("Java"), List.of()),
            new JobMatchingService.ScoredJob(second, 74, List.of("Java"), List.of())));
        when(userJobs.findByUserIdAndJobId(eq(userId), any())).thenReturn(Optional.empty());
        when(userJobs.findRowIdByUserIdAndJobIdIncludingDeleted(eq(userId), any()))
            .thenReturn(Optional.empty());

        ArgumentCaptor<UserJob> saved = ArgumentCaptor.forClass(UserJob.class);
        when(userJobs.save(saved.capture())).thenAnswer(inv -> inv.getArgument(0));

        var summary = delivery.deliver(userId, 1);

        assertThat(summary.delivered()).isEqualTo(1);
        assertThat(saved.getAllValues()).hasSize(1);
        assertThat(saved.getValue().getJobId()).isEqualTo(first.getId());
        org.mockito.Mockito.verifyNoInteractions(scrape);
    }

    @Test
    void deliverOneLiveMatch_insertsAtMostOneAndReturnsThatJob() {
        UserProfile profile = onboardedProfile();
        Job first = sampleJob("Backend Engineer", "Acme Corp");
        Job second = sampleJob("Platform Engineer", "Beta Ltd");
        List<Job> pool = List.of(first, second);
        when(profiles.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(limits.remaining(userId)).thenReturn(10);
        when(cachedJobPool.loadCandidates(profile, 500)).thenReturn(pool);
        when(matcher.topN(any(), eq(profile), eq(pool.size()))).thenReturn(List.of(
            new JobMatchingService.ScoredJob(first, 80, List.of("Java"), List.of()),
            new JobMatchingService.ScoredJob(second, 74, List.of("Java"), List.of())));
        when(userJobs.findByUserIdAndJobId(eq(userId), any())).thenReturn(Optional.empty());
        when(userJobs.findRowIdByUserIdAndJobIdIncludingDeleted(eq(userId), any()))
            .thenReturn(Optional.empty());
        when(jobs.findById(first.getId())).thenReturn(Optional.of(first));

        ArgumentCaptor<UserJob> saved = ArgumentCaptor.forClass(UserJob.class);
        when(userJobs.save(saved.capture())).thenAnswer(inv -> inv.getArgument(0));
        when(userJobs.findActiveDeliveredSince(eq(userId), any())).thenAnswer(inv -> {
            Instant since = inv.getArgument(1);
            return saved.getAllValues().stream()
                .filter(uj -> uj.getDeliveredAt() != null && !uj.getDeliveredAt().isBefore(since))
                .toList();
        });

        var card = delivery.deliverOneLiveMatch(userId);

        assertThat(saved.getAllValues()).hasSize(1);
        assertThat(saved.getValue().getJobId()).isEqualTo(first.getId());
        assertThat(card.jobId()).isEqualTo(first.getId());
        assertThat(card.title()).isEqualTo("Backend Engineer");
        org.mockito.Mockito.verifyNoInteractions(scrape);
    }

    @Test
    void assignFromPool_reactivatedRowRefreshesDeliveredAtAndScoreBreakdown() {
        UserProfile profile = onboardedProfile();
        Job job = sampleJob("Backend Engineer", "Acme Corp");
        UserJob restored = UserJob.builder()
            .userId(userId)
            .jobId(job.getId())
            .matchPercent(11)
            .deliveredAt(Instant.parse("2020-01-01T00:00:00Z"))
            .build();
        when(profiles.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(limits.remaining(userId)).thenReturn(4);
        when(cachedJobPool.loadCandidates(profile, 500)).thenReturn(List.of(job));
        when(matcher.topN(any(), eq(profile), eq(1))).thenReturn(List.of(
            new JobMatchingService.ScoredJob(job, 72, List.of("Java"), List.of())));
        when(userJobs.findByUserIdAndJobId(userId, job.getId()))
            .thenReturn(Optional.empty(), Optional.of(restored));
        when(userJobs.findRowIdByUserIdAndJobIdIncludingDeleted(userId, job.getId()))
            .thenReturn(Optional.of(UUID.randomUUID()));
        when(userJobs.save(restored)).thenReturn(restored);

        Instant before = Instant.now();
        int stored = delivery.assignFromPool(userId);

        assertThat(stored).isEqualTo(1);
        assertThat(restored.getMatchPercent()).isEqualTo(72);
        assertThat(restored.getDeliveredAt()).isAfterOrEqualTo(before);
        assertHeuristicBreakdown(restored.getScoreBreakdown(), 72);
        verify(userJobs).reactivateSoftDeleted(userId, job.getId());
        org.mockito.Mockito.verifyNoInteractions(parallelEval);
    }

    private static void assertHeuristicBreakdown(JsonNode node, int score) {
        assertThat(node).isNotNull();
        assertThat(node.path("matchPercent").asInt()).isEqualTo(score);
        assertThat(node.path("source").asText()).isEqualTo("heuristic");
        assertThat(node.size()).isEqualTo(2);
    }

    private UserProfile onboardedProfile() {
        UserProfile profile = new UserProfile();
        profile.setUserId(userId);
        profile.setOnboarded(true);
        profile.setTargetRoles(new String[] {"Engineer"});
        profile.setMinMatchPercent(40);
        return profile;
    }

    private Job sampleJob(String title, String company) {
        Job job = new Job();
        job.setId(UUID.randomUUID());
        job.setTitle(title);
        job.setCompany(company);
        job.setDescription("Build APIs");
        return job;
    }
}
