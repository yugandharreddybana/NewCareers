package com.careerops.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalTime;

import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NightlyJobCatchupServiceTest {

    @Mock CronJobService cronJobs;
    @Mock ShedlockLastRunProbe shedlock;

    private NightlyJobCatchupService service;

    @BeforeEach
    void setUp() {
        service = new NightlyJobCatchupService(cronJobs, shedlock, null, true);
    }

    @Test
    void runCatchupIfMissed_skipsWhenIngestLockAlreadyRanToday() {
        LocalDate today = LocalDate.now(ShedlockLastRunProbe.DUBLIN);
        LocalTime now = LocalTime.now(ShedlockLastRunProbe.DUBLIN);
        // Clock is LocalTime.now(Dublin); this asserts only the window that is open now.
        if (now.isBefore(LocalTime.of(7, 0))) {
            service.runCatchupIfMissed();
            verifyNoIngest();
            return;
        }
        String lock = now.isBefore(LocalTime.of(18, 0))
                ? "unified_job_ingest_morning"
                : "unified_job_ingest_evening";
        when(shedlock.ranOnLocalDate(lock, today, ShedlockLastRunProbe.DUBLIN)).thenReturn(true);

        service.runCatchupIfMissed();

        verifyNoIngest();
    }

    @Test
    void runCatchupIfMissed_runsMissedIngestForOpenWindow() {
        LocalDate today = LocalDate.now(ShedlockLastRunProbe.DUBLIN);
        LocalTime now = LocalTime.now(ShedlockLastRunProbe.DUBLIN);
        // Clock is LocalTime.now(Dublin); this asserts only the window that is open now.
        if (now.isBefore(LocalTime.of(7, 0))) {
            service.runCatchupIfMissed();
            verifyNoIngest();
            return;
        }
        if (now.isBefore(LocalTime.of(18, 0))) {
            when(shedlock.ranOnLocalDate("unified_job_ingest_morning", today, ShedlockLastRunProbe.DUBLIN))
                    .thenReturn(false);
            service.runCatchupIfMissed();
            verify(cronJobs).morningJobIngest();
            verify(cronJobs, never()).eveningJobIngest();
        } else {
            when(shedlock.ranOnLocalDate("unified_job_ingest_evening", today, ShedlockLastRunProbe.DUBLIN))
                    .thenReturn(false);
            service.runCatchupIfMissed();
            verify(cronJobs).eveningJobIngest();
            verify(cronJobs, never()).morningJobIngest();
        }
        verify(cronJobs, never()).nightlyJobFetch();
        verify(cronJobs, never()).nightlyJobScore();
    }

    private void verifyNoIngest() {
        verify(cronJobs, never()).morningJobIngest();
        verify(cronJobs, never()).eveningJobIngest();
        verify(cronJobs, never()).nightlyJobFetch();
        verify(cronJobs, never()).nightlyJobScore();
    }
}
