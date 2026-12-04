package com.careerops.service;

import com.careerops.model.Job;
import com.careerops.model.UserProfile;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;

import java.util.*;
import java.util.Locale;
import java.util.stream.Collectors;

/**
 * Fast, deterministic, zero-cost pre-scoring of jobs against a user profile.
 *
 * Runs BEFORE Gemini to select the best candidates for deep AI evaluation,
 * reducing wasted Gemini API calls on irrelevant jobs.
 *
 * Score breakdown (100 points max):
 *   35 pts – tech stack keyword overlap (title + description)
 *   25 pts – exact role family (also a hard gate)
 *   15 pts – experience band (15 same, 8 adjacent or unstated)
 *   10 pts – location match
 *   7 pts – salary range compatibility (3 if unlisted)
 *   5 pts – recency bonus (today=5, 3 days=3, week=1)
 */
@Service
public class JobMatchingService {

    public record ScoredJob(Job job, int score, List<String> matchedTerms, List<String> reasons) {}

    private final Clock clock;

    public JobMatchingService(Clock clock) {
        this.clock = clock;
    }

    /** Score all jobs and return sorted top-N. */
    public List<ScoredJob> topN(List<Job> jobs, UserProfile profile, int n) {
        return jobs.stream()
            .map(j -> score(j, profile))
            .filter(s -> isRelevantForProfile(s, profile))
            .sorted(Comparator.comparingInt(ScoredJob::score).reversed())
            .limit(n)
            .collect(Collectors.toList());
    }

    /**
     * When the user set target roles or tech stack, require at least one signal in the
     * job title/description — otherwise Ireland-only location scoring floods the pipeline.
     */
    public static boolean isRelevantForProfile(ScoredJob candidate, UserProfile profile) {
        if (candidate == null || candidate.score() < 10) return false;
        if (!hasRoleOrStackPreference(profile)) return true;
        return isRoleOrStackRelevant(candidate);
    }

    public static boolean hasRoleOrStackPreference(UserProfile profile) {
        if (profile == null) return false;
        boolean hasRoles = profile.getTargetRoles() != null
                && Arrays.stream(profile.getTargetRoles()).anyMatch(r -> r != null && !r.isBlank());
        boolean hasStack = profile.getTechStack() != null
                && Arrays.stream(profile.getTechStack()).anyMatch(t -> t != null && !t.isBlank());
        return hasRoles || hasStack;
    }

    public static boolean isRoleOrStackRelevant(ScoredJob candidate) {
        if (candidate == null || candidate.reasons() == null) return false;
        return candidate.reasons().stream().anyMatch(r -> {
            String lower = r.toLowerCase(Locale.ROOT);
            return lower.contains("role match") || lower.contains("stack keywords matched");
        });
    }

    /** Convenience: return the top 3 best matches. */
    public List<ScoredJob> top3(List<Job> jobs, UserProfile profile) {
        return topN(jobs, profile, 3);
    }

    private ScoredJob score(Job job, UserProfile profile) {
        if (!RoleFamily.matches(job.getTitle(), profile.getTargetRoles())) {
            return new ScoredJob(job, 0, List.of(), List.of());
        }
        int userBand = ExperienceBand.ofProfile(profile.getExperienceLevel());
        int jobBand = ExperienceBand.ofJob(job.getTitle(), job.getDescription());
        if (!ExperienceBand.compatible(userBand, jobBand)) {
            return new ScoredJob(job, 0, List.of(), List.of());
        }

        int           points  = 0;
        List<String>  matched = new ArrayList<>();
        List<String>  reasons = new ArrayList<>();

        points += ExperienceBand.points(userBand, jobBand);
        reasons.add("Experience band " + userBand + " vs " + jobBand);
        points += 25;
        reasons.add("Exact role family match");

        String haystack = ((job.getTitle()       == null ? "" : job.getTitle()) + " "
                        + (job.getDescription()  == null ? "" : job.getDescription())).toLowerCase();

        // ── 1. Tech stack (35 pts) ────────────────────────────────────────────
        // Filter blanks to avoid divide-by-zero or skewed scoring
        String[] stack = profile.getTechStack() == null ? new String[0] :
                        Arrays.stream(profile.getTechStack())
                              .filter(s -> s != null && !s.isBlank())
                              .toArray(String[]::new);

        if (stack.length > 0) {
            int stackHits = 0;
            String hayLower = haystack.toLowerCase(Locale.ROOT);
            for (String skill : stack) {
                if (CvSkillCanonical.jobHaystackContains(hayLower, skill)) {
                    matched.add(skill);
                    stackHits++;
                }
            }
            if (stackHits == 0) {
                return new ScoredJob(job, 0, List.of(), List.of());
            }
            int stackScore = Math.min(35, (stackHits * 35) / stack.length);
            points += stackScore;
            reasons.add(stackHits + "/" + stack.length + " stack keywords matched");
        }

        // ── 3. Location (10 pts, exact hit folded in) ─────────────────────────
        String locStr = job.getLocation() == null ? "" : job.getLocation().toLowerCase();
        boolean locationMatch = JobDeliveryFilters.isLocationMatch(locStr, profile);
        boolean exactLocation = false;
        if (profile.getLocation() != null && !profile.getLocation().isBlank()) {
            exactLocation = locStr.contains(profile.getLocation().toLowerCase(Locale.ROOT));
        }

        if (locationMatch || exactLocation) {
            points += 10;
            if (locationMatch) reasons.add("Location compatible");
            if (exactLocation) reasons.add("Exact location match");
        } else if (locStr.isBlank() || locStr.contains("unknown") || locStr.contains("not specified")) {
            points += 5;
        }

        // ── 4. Salary (7 pts, 3 if unlisted, 0 if max is below salaryMin) ────
        if (profile.getSalaryMin() != null && job.getSalaryMax() != null && job.getSalaryMax() > 0) {
            if (job.getSalaryMax() >= profile.getSalaryMin()) {
                points += 7;
                reasons.add("Salary compatible");
            }
        } else {
            points += 3;
        }

        // ── 5. Recency (5 pts) ────────────────────────────────────────────────
        if (job.getPostedAt() != null) {
            long now = Instant.now(clock).toEpochMilli();
            long hoursOld = (now - job.getPostedAt().toEpochMilli()) / 3_600_000L;
            if      (hoursOld <= 24)  { points += 5; reasons.add("Posted today"); }
            else if (hoursOld <= 72)  { points += 3; reasons.add("Posted last 3 days"); }
            else if (hoursOld <= 168) { points += 1; reasons.add("Posted this week"); }
        }

        return new ScoredJob(job, Math.min(100, points), matched, reasons);
    }
}
