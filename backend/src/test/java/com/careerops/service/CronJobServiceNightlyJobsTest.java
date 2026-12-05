package com.careerops.service;

import com.careerops.model.UserProfile;
import com.careerops.repository.ApplicationTaskRepository;
import com.careerops.repository.AuditLogRepository;
import com.careerops.repository.DailyFetchLogRepository;
import com.careerops.repository.PasswordResetRepository;
import com.careerops.repository.ReferralOutboxRepository;
import com.careerops.repository.RefreshTokenRepository;
import com.careerops.repository.SkillRunRepository;
import com.careerops.repository.UserConsentRepository;
import com.careerops.repository.UserProfileRepository;
import com.careerops.repository.UserRepository;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CronJobServiceNightlyJobsTest {

    @Mock JobDeliveryService delivery;
    @Mock UserProfileRepository profiles;
    @Mock JobDigestService digest;
    @Mock DeduplicationService dedup;
    @Mock DailyFetchLogRepository fetchLogs;
    @Mock WeeklyDigestService weeklyDigest;
    @Mock UserRepository users;
    @Mock ApplicationTaskRepository taskRepo;
    @Mock EmailService email;
    @Mock ReferralService referralService;
    @Mock ReferralOutboxRepository referralOutbox;
    @Mock SkillRunRepository skillRuns;
    @Mock RefreshTokenRepository refreshTokens;
    @Mock AuditLogRepository auditLogs;
    @Mock PasswordResetRepository passwordResets;
    @Mock UserConsentRepository userConsents;
    @Mock AuditLogService audit;
    @Mock UnifiedJobIngestService unifiedIngest;

    private SimpleMeterRegistry meterRegistry;
    private CronJobService cronJobService;

    @BeforeEach
    void setUp() {
        meterRegistry = new SimpleMeterRegistry();
        cronJobService = new CronJobService(
                delivery, profiles, digest, dedup, fetchLogs, weeklyDigest,
                users, taskRepo, email, referralService, referralOutbox,
                skillRuns, meterRegistry, refreshTokens,
                auditLogs, passwordResets, userConsents, audit,
                unifiedIngest);
    }

    @Test
    void morningJobIngest_runsUnifiedIngestOnceAndAssignsEachProfile() {
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();
        when(profiles.findAllByOnboardedTrue()).thenReturn(List.of(profile(first), profile(second)));
        when(unifiedIngest.run()).thenReturn(new UnifiedJobIngestService.IngestResult(2, 4, 3));

        cronJobService.morningJobIngest();

        verify(unifiedIngest).run();
        verify(delivery).assignFromPool(first);
        verify(delivery).assignFromPool(second);
        verify(delivery, never()).fetchAndStoreOnly(any());
    }

    @Test
    void eveningJobIngest_runsUnifiedIngestOnceAndAssignsEachProfile() {
        UUID userId = UUID.randomUUID();
        when(profiles.findAllByOnboardedTrue()).thenReturn(List.of(profile(userId)));
        when(unifiedIngest.run()).thenReturn(new UnifiedJobIngestService.IngestResult(1, 1, 1));

        cronJobService.eveningJobIngest();

        verify(unifiedIngest).run();
        verify(delivery).assignFromPool(userId);
        verify(delivery, never()).fetchAndStoreOnly(any());
    }

    @Test
    void morningJobIngest_doesNotAssignWhenIngestFails() {
        when(unifiedIngest.run()).thenThrow(new RuntimeException("firecrawl down"));

        cronJobService.morningJobIngest();

        verify(delivery, never()).assignFromPool(any());
        verify(delivery, never()).fetchAndStoreOnly(any());
        assertThat(meterRegistry.counter("cron.job.failed", "job", "unifiedJobIngest").count())
            .isEqualTo(1.0);
    }

    @Test
    void nightlyJobScore_skipsDeterministicFeedScore() {
        cronJobService.nightlyJobScore();

        verify(delivery, never()).scoreStoredJobs(any(), anyInt());
        verify(profiles, never()).findAllByOnboardedTrue();
        assertThat(meterRegistry.counter("cron.job.failed", "job", "nightlyJobScore").count())
            .isEqualTo(0.0);
    }

    private static UserProfile profile(UUID userId) {
        UserProfile profile = new UserProfile();
        profile.setUserId(userId);
        return profile;
    }
}
