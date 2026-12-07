package com.careerops.service;

import com.careerops.exception.AiExecutionException;
import com.careerops.exception.PlanLimitExceededException;
import com.careerops.model.SubscriptionPlan;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;

class QuotaReservationConcurrencyTest {

    @Test
    void concurrentSkillRuns_remainingOneRun_allowsOnlyOneAndRejectsSecond() throws Exception {
        QuotaReservationService service = new QuotaReservationService();
        UUID orgId = UUID.randomUUID();
        UUID user1 = UUID.randomUUID();
        UUID user2 = UUID.randomUUID();

        AtomicInteger committedRuns = new AtomicInteger(4); // FREE limit is 5 -> 1 remaining
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch holdInFlight = new CountDownLatch(1);
        AtomicInteger succeeded = new AtomicInteger(0);
        AtomicInteger blocked = new AtomicInteger(0);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Callable<Void>> tasks = List.of(user1, user2).stream().<Callable<Void>>map(uid -> () -> {
            ready.countDown();
            start.await(5, TimeUnit.SECONDS);
            try (QuotaReservationService.Reservation r = service.reserve(
                    orgId, uid, 1, 5L, false, SubscriptionPlan.FREE,
                    4_000L, 50_000L, false,
                    () -> (long) committedRuns.get(),
                    () -> 0L)) {
                succeeded.incrementAndGet();
                holdInFlight.await(2, TimeUnit.SECONDS);
                committedRuns.incrementAndGet();
            } catch (PlanLimitExceededException ple) {
                blocked.incrementAndGet();
            }
            return null;
        }).toList();

        List<Future<Void>> futures = new ArrayList<>();
        for (Callable<Void> task : tasks) {
            futures.add(pool.submit(task));
        }
        ready.await(5, TimeUnit.SECONDS);
        start.countDown();
        // Release after brief overlap so the second thread sees the in-flight reservation
        Thread.sleep(150);
        holdInFlight.countDown();

        for (Future<Void> f : futures) {
            f.get(5, TimeUnit.SECONDS);
        }
        pool.shutdown();

        assertThat(succeeded.get()).isEqualTo(1);
        assertThat(blocked.get()).isEqualTo(1);
        assertThat(committedRuns.get()).isEqualTo(5);
        assertThat(service.reservedRuns(orgId)).isEqualTo(0L);
    }

    @Test
    void concurrentTokenBudget_nearDailyLimit_preventsOvershoot() throws Exception {
        QuotaReservationService service = new QuotaReservationService();
        UUID orgId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();

        AtomicLong committedTokens = new AtomicLong(48_000L); // 2,000 remaining out of 50,000
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch holdInFlight = new CountDownLatch(1);
        AtomicInteger succeeded = new AtomicInteger(0);
        AtomicInteger budgetBlocked = new AtomicInteger(0);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Callable<Void>> tasks = List.of(1, 2).stream().<Callable<Void>>map(idx -> () -> {
            ready.countDown();
            start.await(5, TimeUnit.SECONDS);
            try (QuotaReservationService.Reservation r = service.reserve(
                    orgId, userId, 1, 100L, true, SubscriptionPlan.PRO,
                    4_000L, 50_000L, false,
                    () -> 0L,
                    committedTokens::get)) {
                succeeded.incrementAndGet();
                holdInFlight.await(2, TimeUnit.SECONDS);
                committedTokens.addAndGet(2_500L);
            } catch (AiExecutionException ex) {
                if (ex.getKind() == AiExecutionException.ErrorKind.BUDGET_EXHAUSTED) {
                    budgetBlocked.incrementAndGet();
                }
            }
            return null;
        }).toList();

        List<Future<Void>> futures = new ArrayList<>();
        for (Callable<Void> task : tasks) {
            futures.add(pool.submit(task));
        }
        ready.await(5, TimeUnit.SECONDS);
        start.countDown();
        Thread.sleep(150);
        holdInFlight.countDown();

        for (Future<Void> f : futures) {
            f.get(5, TimeUnit.SECONDS);
        }
        pool.shutdown();

        assertThat(succeeded.get()).isEqualTo(1);
        assertThat(budgetBlocked.get()).isEqualTo(1);
        assertThat(service.reservedTokens(userId)).isEqualTo(0L);
    }
}
