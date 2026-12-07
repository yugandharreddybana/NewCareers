package com.careerops.service;

import com.careerops.exception.AiExecutionException;
import com.careerops.exception.AiExecutionException.ErrorKind;
import com.careerops.exception.PlanLimitExceededException;
import com.careerops.model.SubscriptionPlan;
import org.springframework.stereotype.Service;

import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Supplier;

/**
 * In-flight quota reservation guard preventing concurrent requests from overshooting
 * monthly skill-run limits or daily AI token budgets while LLM HTTP calls are running
 * outside DB transactions.
 */
@Service
public class QuotaReservationService {

    private final ConcurrentHashMap<UUID, Object> orgLocks = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<UUID, Object> userLocks = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<UUID, AtomicInteger> reservedRunsByOrg = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<UUID, AtomicLong> reservedTokensByUser = new ConcurrentHashMap<>();

    public static long estimatedTokensForSkill(String skill) {
        if (skill == null) return 2_000L;
        return switch (skill) {
            case "tailor-resume" -> 4_000L;
            case "evaluate", "prep-interview", "skills-gap-plan" -> 3_000L;
            case "cover-letter" -> 2_000L;
            default -> 2_000L;
        };
    }

    public Reservation reserve(
            UUID orgId,
            UUID userId,
            int runCost,
            long maxMonthlyRuns,
            boolean unlimitedRuns,
            SubscriptionPlan plan,
            long estimatedTokens,
            long dailyTokenBudget,
            boolean unlimitedTokens,
            Supplier<Long> currentOrgRunsSupplier,
            Supplier<Long> currentUserTokensSupplier) {
        Object lock = orgId != null
                ? orgLocks.computeIfAbsent(orgId, k -> new Object())
                : userLocks.computeIfAbsent(userId, k -> new Object());

        synchronized (lock) {
            if (!unlimitedRuns && orgId != null && maxMonthlyRuns >= 0) {
                long usedRuns = currentOrgRunsSupplier.get();
                int inFlightRuns = reservedRunsByOrg
                        .computeIfAbsent(orgId, k -> new AtomicInteger(0))
                        .get();
                if (usedRuns + inFlightRuns + runCost > maxMonthlyRuns) {
                    throw PlanLimitExceededException.of("ai_skill_run",
                            plan != null ? plan : SubscriptionPlan.FREE);
                }
            }

            if (!unlimitedTokens && userId != null && dailyTokenBudget >= 0) {
                long usedTokens = currentUserTokensSupplier.get();
                long inFlightTokens = reservedTokensByUser
                        .computeIfAbsent(userId, k -> new AtomicLong(0))
                        .get();
                if (usedTokens + inFlightTokens >= dailyTokenBudget) {
                    throw new AiExecutionException(
                            ErrorKind.BUDGET_EXHAUSTED,
                            "Daily token budget exhausted. Please try again tomorrow.");
                }
            }

            if (!unlimitedRuns && orgId != null && runCost > 0) {
                reservedRunsByOrg.computeIfAbsent(orgId, k -> new AtomicInteger(0))
                        .addAndGet(runCost);
            }
            if (!unlimitedTokens && userId != null && estimatedTokens > 0) {
                reservedTokensByUser.computeIfAbsent(userId, k -> new AtomicLong(0))
                        .addAndGet(estimatedTokens);
            }
        }

        return new Reservation(
                orgId,
                userId,
                (!unlimitedRuns && orgId != null) ? runCost : 0,
                (!unlimitedTokens && userId != null) ? estimatedTokens : 0L,
                reservedRunsByOrg,
                reservedTokensByUser);
    }

    public long reservedRuns(UUID orgId) {
        if (orgId == null) return 0L;
        AtomicInteger val = reservedRunsByOrg.get(orgId);
        return val == null ? 0L : Math.max(0, val.get());
    }

    public long reservedTokens(UUID userId) {
        if (userId == null) return 0L;
        AtomicLong val = reservedTokensByUser.get(userId);
        return val == null ? 0L : Math.max(0L, val.get());
    }

    public static final class Reservation implements AutoCloseable {
        private final UUID orgId;
        private final UUID userId;
        private final int runCost;
        private final long tokenEstimate;
        private final ConcurrentHashMap<UUID, AtomicInteger> reservedRunsByOrg;
        private final ConcurrentHashMap<UUID, AtomicLong> reservedTokensByUser;
        private final AtomicBoolean released = new AtomicBoolean(false);

        private Reservation(
                UUID orgId,
                UUID userId,
                int runCost,
                long tokenEstimate,
                ConcurrentHashMap<UUID, AtomicInteger> reservedRunsByOrg,
                ConcurrentHashMap<UUID, AtomicLong> reservedTokensByUser) {
            this.orgId = orgId;
            this.userId = userId;
            this.runCost = runCost;
            this.tokenEstimate = tokenEstimate;
            this.reservedRunsByOrg = reservedRunsByOrg;
            this.reservedTokensByUser = reservedTokensByUser;
        }

        @Override
        public void close() {
            if (!released.compareAndSet(false, true)) {
                return;
            }
            if (orgId != null && runCost > 0) {
                reservedRunsByOrg.computeIfPresent(orgId, (k, v) -> {
                    v.updateAndGet(cur -> Math.max(0, cur - runCost));
                    return v;
                });
            }
            if (userId != null && tokenEstimate > 0) {
                reservedTokensByUser.computeIfPresent(userId, (k, v) -> {
                    v.updateAndGet(cur -> Math.max(0L, cur - tokenEstimate));
                    return v;
                });
            }
        }
    }
}
