package com.careerops.service;

import com.careerops.model.Job;
import com.careerops.model.UserProfile;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Actionable CV coaching tips for a specific job.
 * Each tip names the target section, the JD-tied gap, and a ready-to-copy rewrite.
 * Tips are ordered highest ATS/recruiter impact first. Never emits em/en dashes.
 */
public final class CvResumeCoachTips {

    private CvResumeCoachTips() {}

    public static List<String> build(
            Job job,
            UserProfile profile,
            List<String> matchedInPosting,
            List<String> gapsInPosting,
            int matchPercent,
            String rawJobDescription) {

        List<String> tips = new ArrayList<>();
        String title = safe(job.getTitle());
        String company = safe(job.getCompany());
        String jd = rawJobDescription == null ? "" : rawJobDescription;

        // Highest impact first: gaps (keywords), summary, bullets, ATS density, sponsorship, closing.
        int gapSlots = 0;
        for (String gap : gapsInPosting.stream().limit(4).toList()) {
            CvSkillContext ctx = CvSkillContext.from(gap, jd);
            String tip = gapTip(ctx, title, company);
            if (!tips.contains(tip)) {
                tips.add(tip);
                gapSlots++;
            }
        }

        tips.add(summaryTip(title, company, matchedInPosting, matchPercent));

        if (!"this role".equals(title)) {
            tips.add(headlineTip(title));
        }

        if (gapSlots == 0 && !matchedInPosting.isEmpty()) {
            tips.add(bulletTip(matchedInPosting, title, company));
        }

        if (matchedInPosting.size() <= 3 && !matchedInPosting.isEmpty()) {
            tips.add(atsDensityTip(title, matchedInPosting.size(), matchedInPosting));
        }

        if (Boolean.TRUE.equals(profile.getSponsorshipRequired())
                && !Boolean.TRUE.equals(job.getSponsorship())) {
            tips.add(sponsorshipTip());
        }

        tips.add(closingTip(title, company, matchPercent, gapsInPosting.size()));

        return tips.stream().distinct().limit(8).map(DashSanitizer::sanitize).toList();
    }

    public static List<String> build(
            Job job,
            UserProfile profile,
            List<String> matchedInPosting,
            List<String> gapsInPosting,
            int matchPercent) {
        return build(job, profile, matchedInPosting, gapsInPosting, matchPercent, "");
    }

    static String formatTip(String section, String whatWhy, String rewrite) {
        return "Target section: " + section
            + "\nWhat to change & why: " + whatWhy
            + "\nReady-to-copy rewrite: " + rewrite;
    }

    private static String summaryTip(
            String title, String company,
            List<String> matched, int matchPercent) {

        if (matched.isEmpty()) {
            return formatTip(
                "Professional Summary",
                "Zero keyword overlap with the required stack for \"" + title + "\" at " + company
                    + ". Recruiters and ATS score the first lines hardest, so open with role-aligned identity "
                    + "and force in the top JD hard skills only after Tailor CV surfaces matches you can defend.",
                "\"[Seniority] [domain] engineer with [X]+ years delivering [product/domain], specialising in "
                    + "[skill 1], [skill 2], and [skill 3]. Proven at [quantified outcome with unit] for teams "
                    + "like " + company + ".\""
            );
        }
        String topStack = String.join(", ",
            matched.stream().limit(3).map(CvResumeCoachTips::cap).toList());
        String metricAnchor = matchPercent >= 75
            ? "latency, throughput, or infrastructure cost"
            : "revenue, user growth, or delivery speed";
        return formatTip(
            "Professional Summary",
            "Lead with seniority + domain, then name " + topStack
                + " explicitly (words recruiters scan in the first 6 seconds for this JD). "
                + "Close with one quantified win tied to " + metricAnchor + ".",
            "\"[Seniority] engineer targeting " + title + " roles, with hands-on "
                + topStack + ". Delivered [outcome] that improved " + metricAnchor
                + " by [X% / ms / GBP], ready to apply the same approach at " + company + ".\""
        );
    }

    private static String headlineTip(String title) {
        String ex = title.length() > 38 ? title.substring(0, 35) + "\u2026" : title;
        return formatTip(
            "Contact / Headline (or Experience role title line)",
            "Recruiters keyword-search role titles. If your current title differs from \"" + ex
                + "\", keep your real title and add a bracketed descriptor so ATS and humans both match.",
            "\"Software Engineer (" + ex + ")\"  (keep the verified employer title; only add the descriptor)"
        );
    }

    static String gapTip(CvSkillContext ctx, String jobTitle, String company) {
        String skill = ctx.name();
        boolean hot = ctx.likelyRequired();
        boolean header = ctx.appearsInJobSummary();
        int freq = ctx.jdFrequency();

        String urgency = header
            ? "This is a headline requirement for " + jobTitle + ". "
            : hot
                ? "Mentioned " + freq + "x in the JD (strong ATS signal). "
                : "The posting calls out " + skill + ". ";

        return switch (ctx.category()) {
            case LANGUAGE -> formatTip(
                "Work Experience (and Technical Skills)",
                urgency + "Gap: " + skill + " (language). Add it only with a shipped project. "
                    + languageProofBar(skill),
                "\"Built a " + skill + " [service/CLI] that [what it did], reducing [metric] by [X%/ms/GBP] "
                    + "for [team/customer] at [employer].\""
            );
            case FRAMEWORK -> formatTip(
                "Work Experience (and Technical Skills)",
                urgency + "Gap: " + skill + " (framework). Hiring managers probe internals, not tutorials. "
                    + frameworkProofBar(skill),
                "\"Built [feature] with " + skill + " for " + company
                    + "-style workloads; reduced [metric] by [X] while keeping [constraint].\""
            );
            case DATABASE -> formatTip(
                "Work Experience",
                urgency + "Gap: " + skill + " (database). Interviewers for " + jobTitle
                    + " will probe schema design and " + databaseDeepDive(skill) + ". "
                    + "\"Used " + skill + "\" without scale is ignored.",
                "\"Designed and tuned " + skill + " schemas handling [N rows / GB / QPS], cutting "
                    + "[query latency / incidents] by [X%] via [index/partition/caching change].\""
            );
            case CLOUD -> formatTip(
                "Technical Skills and Work Experience",
                urgency + "Gap: " + skill + " (cloud). List specific services, not just the platform. "
                    + cloudDeepDive(skill),
                "\"Operated " + skill + " [named service] at [requests/s or GB], reducing P99 latency by "
                    + "[X%] through [concrete change] for [product/team].\""
            );
            case DEVOPS -> formatTip(
                "Work Experience",
                urgency + "Gap: " + skill + " (DevOps/infra). " + devopsProofBar(skill),
                "\"Owned " + skill + " pipelines/clusters serving [scope]; cut deploy time / failure rate by "
                    + "[X] after fixing [failure mode].\""
            );
            case DATA -> formatTip(
                "Work Experience (and Projects if newer)",
                urgency + "Gap: " + skill + " (data/ML). " + dataProofBar(skill),
                "\"Processed [GB/TB/day] with " + skill + " on [platform], applying [optimisation] that "
                    + "improved [latency/cost/accuracy] by [X].\""
            );
            case TESTING -> formatTip(
                "Work Experience",
                urgency + "Gap: " + skill + " (testing). Go beyond \"wrote unit tests\". "
                    + "Document coverage delta, regressions caught, or a " + skill + " pattern you applied.",
                "\"Added " + skill + " gate to CI, catching [N] regressions pre-production and cutting "
                    + "PR cycle time by [X%].\""
            );
            case ARCHITECTURE -> formatTip(
                "Work Experience",
                urgency + "Gap: " + skill + " (architecture/methodology). Do not list it as a skill tag; "
                    + "demonstrate it in a bullet. Interviewers will ask for a trade-off walkthrough.",
                "\"Introduced [" + skill + " pattern] to [problem]; reduced [coupling/latency/incidents] by "
                    + "[X] across [scope].\""
            );
            case SOFT_SKILL -> formatTip(
                "Professional Summary or Work Experience",
                urgency + "Gap: " + skill + ". Soft skills are validated through stories, not skill tags. "
                    + "Replace the tag with who you influenced, stakes, and what changed.",
                "\"Led [N]-person effort on [initiative], aligning [stakeholders] to ship [outcome] by "
                    + "[date/metric].\""
            );
            default -> formatTip(
                "Work Experience (and Technical Skills)",
                urgency + "Gap: " + skill + ". The posting uses this term "
                    + (freq > 1 ? freq + " times" : "at least once")
                    + ". Add only with a specific deliverable you can defend in interview.",
                "\"Delivered [what you built using " + skill + "] for [context], improving [metric] by [X].\""
            );
        };
    }

    /** Backward-compatible overload used by older call sites/tests. */
    static String gapTip(CvSkillContext ctx, String jobTitle) {
        return gapTip(ctx, jobTitle, "this employer");
    }

    private static String languageProofBar(String skill) {
        String s = skill.toLowerCase(Locale.ROOT);
        if (s.contains("rust"))
            return "Minimum bar: one published crate or merged upstream PR.";
        if (s.contains("c++") || s.contains("cpp"))
            return "Minimum bar: shipped production C++ (systems or performance-critical).";
        if (s.contains("go") || s.contains("golang"))
            return "Minimum bar: a Go service/CLI with goroutine/channel usage documented.";
        if (s.contains("python"))
            return "Minimum bar: one shipped script/service with a named library and a % or time metric.";
        return "Minimum bar: one shipped project with this language, link in CV or GitHub.";
    }

    private static String frameworkProofBar(String skill) {
        String s = skill.toLowerCase(Locale.ROOT);
        if (s.contains("react") || s.contains("next"))
            return "Be ready on SSR/SSG/RSC, state strategy, and bundle/hydration performance.";
        if (s.contains("spring"))
            return "Be ready on bean lifecycle, transactions, and security filter chain.";
        if (s.contains("angular"))
            return "Be ready on OnPush change detection, lazy loading, and RxJS.";
        if (s.contains("vue"))
            return "Be ready on Composition API, Pinia, and SSR with Nuxt.";
        return "Be ready to explain one lifecycle, one performance pattern, and one debugging approach.";
    }

    private static String databaseDeepDive(String skill) {
        String s = skill.toLowerCase(Locale.ROOT);
        if (s.contains("postgres") || s.contains("sql"))
            return "EXPLAIN ANALYZE, index design, and pool sizing";
        if (s.contains("mongo"))
            return "document schema, compound/sparse indexes, and aggregation performance";
        if (s.contains("redis"))
            return "eviction policy, key expiry, and pub/sub vs Streams";
        if (s.contains("elasticsearch") || s.contains("opensearch"))
            return "mapping design, shard sizing, and relevance tuning";
        if (s.contains("cassandra"))
            return "partition keys, consistency levels, and compaction";
        if (s.contains("dynamo"))
            return "single-table design, GSI/LSI, and capacity mode";
        return "query performance, data model design, and scale concerns";
    }

    private static String cloudDeepDive(String skill) {
        String s = skill.toLowerCase(Locale.ROOT);
        if (s.contains("aws"))
            return "Prefer depth (ECS/EKS + RDS + IAM + CloudWatch) over listing every service.";
        if (s.contains("gcp") || s.contains("google cloud"))
            return "Strong signals: BigQuery + Cloud Run/GKE + Pub/Sub semantics.";
        if (s.contains("azure"))
            return "Strong signals: AKS + Service Bus + Managed Identity + IaC.";
        return "Name the services you operated, region/scale, and one SLO or cost outcome.";
    }

    private static String devopsProofBar(String skill) {
        String s = skill.toLowerCase(Locale.ROOT);
        if (s.contains("kubernetes") || s.contains("k8s"))
            return "Minimum bar: production cluster ops (HPA, PDBs, limits, a real incident).";
        if (s.contains("terraform"))
            return "Minimum bar: multi-resource estate with remote state and modules.";
        if (s.contains("docker"))
            return "Go beyond \"containerised apps\": multi-stage builds, caching, or hardening.";
        if (s.contains("github actions") || s.contains("gitlab ci") || s.contains("jenkins"))
            return "Document stages, gates, and a before/after build or deploy metric.";
        return "Document what you operated, at what scale, and what broke and how you fixed it.";
    }

    private static String dataProofBar(String skill) {
        String s = skill.toLowerCase(Locale.ROOT);
        if (s.contains("kafka"))
            return "Minimum bar: production consumer group (lag, delivery semantics, partition keys).";
        if (s.contains("spark"))
            return "Minimum bar: optimised job with engine, volume (TB/day), and the optimisation.";
        if (s.contains("pytorch") || s.contains("tensorflow") || s.contains("keras"))
            return "Minimum bar: deployed endpoint metrics or public notebook with results.";
        if (s.contains("dbt"))
            return "Document model count, tests, and a materialisation decision.";
        if (s.contains("airflow") || s.contains("prefect"))
            return "Document DAG count, a retry/backfill you solved, and daily volume.";
        return "Quote data volume, platform, and a concrete optimisation or reliability win.";
    }

    private static String bulletTip(List<String> matched, String title, String company) {
        String topTwo = String.join(" and ",
            matched.stream().limit(2).map(CvResumeCoachTips::cap).toList());
        return formatTip(
            "Work Experience",
            "Your CV already covers " + topTwo + ". For " + title + " at " + company
                + ", the differentiator is scale and ownership. Delete \"responsible for\" / \"involved in\".",
            "\"[Shipped/Redesigned/Automated] [what you built] with " + topTwo
                + " at [scale], cutting [metric] by [X] and enabling [team/business outcome].\""
        );
    }

    private static String atsDensityTip(String title, int matchCount, List<String> matched) {
        String sample = matched.isEmpty() ? "each key skill" : cap(matched.get(0));
        return formatTip(
            "Professional Summary and Work Experience",
            "ATS keyword density is thin: only " + matchCount + " required skill"
                + (matchCount == 1 ? "" : "s") + " surfaced for \"" + title
                + "\". Most ATS systems weight the first ~400 words. Appear each key skill twice "
                + "(summary + one bullet) without stuffing.",
            "Summary snippet: \"... including " + sample + " ...\" then experience bullet: "
                + "\"Delivered [project] using " + sample + ", improving [metric] by [X].\""
        );
    }

    private static String sponsorshipTip() {
        return formatTip(
            "Contact Information",
            "You need sponsorship and this role may not offer it. Front-load authorisation so recruiters "
                + "who cannot sponsor do not waste a screen.",
            "\"Open to work | Requires Skilled Worker visa sponsorship\""
        );
    }

    private static String closingTip(
            String title, String company, int matchPercent, int gapCount) {
        if (matchPercent < 55) {
            return formatTip(
                "Application strategy (before deep rewrite)",
                "Strategic fit is " + matchPercent + "%. Tailoring alone will not close a "
                    + (100 - matchPercent) + "% gap. Confirm \"" + title
                    + "\" sits in your target family; treat this as a reach application.",
                "Prioritise higher-overlap roles first; if you still apply, rewrite only the top 2 gap tips above."
            );
        }
        if (matchPercent < 75) {
            return formatTip(
                "Work Experience (focus rewrite)",
                "Match is " + matchPercent + "%: solid enough to apply, but " + company
                    + "'s recruiter will notice the " + gapCount + " gap skill"
                    + (gapCount == 1 ? "" : "s") + ". Focus exclusively on the top 2 gaps; "
                    + title + " screens probe every listed technology.",
                "One STAR bullet per top gap skill (see gap tips above); do not pad skills you cannot defend."
            );
        }
        return formatTip(
            "Final ATS plain-text pass",
            "Match is " + matchPercent + "% (strong). Export a tailored PDF, then paste the first half-page "
                + "into plain text. If key stack words disappear, formatting is hiding them from ATS.",
            "Ensure summary, headline, and top two bullets echo " + company
                + "'s exact language for the primary required skills."
        );
    }

    private static String cap(String s) {
        if (s == null || s.isBlank()) return s;
        String[] words = s.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String w : words) {
            if (!sb.isEmpty()) sb.append(' ');
            sb.append(Character.toUpperCase(w.charAt(0))).append(w.substring(1));
        }
        return sb.toString();
    }

    private static String safe(String s) {
        return s == null || s.isBlank() ? "this role" : s.trim();
    }
}
