package com.careerops.service;

import com.careerops.model.Job;
import com.careerops.model.JobListing;
import com.careerops.model.UserProfile;
import com.careerops.repository.JobRepository;
import com.careerops.repository.UserProfileRepository;
import com.careerops.service.sources.FingerprintUtil;
import com.careerops.service.sources.FirecrawlJobSource;
import com.careerops.service.sources.IndeedRssSource;
import com.careerops.service.sources.IrishJobsSource;
import com.careerops.service.sources.JobPostingFingerprint;
import com.careerops.service.sources.JobsIeSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Writes shared {@code careerops.jobs} rows once per distinct role.
 * Does not create user-job rows and does not call NVIDIA.
 */
@Service
public class UnifiedJobIngestService {

    private static final Logger log = LoggerFactory.getLogger(UnifiedJobIngestService.class);

    // ponytail: 10 matches FirecrawlJobSource's search window and the fallback cap. Raise both together if the window grows.
    private static final int LISTING_CAP = 10;

    private final UserProfileRepository profiles;
    private final JobRepository jobs;
    private final FirecrawlJobSource firecrawl;
    private final IrishJobsSource irishJobs;
    private final JobsIeSource jobsIe;
    private final IndeedRssSource indeed;

    public UnifiedJobIngestService(
            UserProfileRepository profiles,
            JobRepository jobs,
            FirecrawlJobSource firecrawl,
            IrishJobsSource irishJobs,
            JobsIeSource jobsIe,
            IndeedRssSource indeed) {
        this.profiles = profiles;
        this.jobs = jobs;
        this.firecrawl = firecrawl;
        this.irishJobs = irishJobs;
        this.jobsIe = jobsIe;
        this.indeed = indeed;
    }

    public IngestResult run() {
        List<UserProfile> onboarded = profiles.findAllByOnboardedTrue();
        List<String> queries = RoleQueryCatalog.queries(onboarded);
        String location = JobFetchSettings.staticDeliveryLocation();
        int maxAgeDays = JobFetchSettings.staticMaxAgeDays();

        int fetched = 0;
        int inserted = 0;
        for (String query : queries) {
            List<JobListing> listings = fetch(query, location, maxAgeDays);
            fetched += listings.size();
            for (JobListing listing : listings) {
                if (insertIfNew(listing)) {
                    inserted++;
                }
            }
        }
        return new IngestResult(queries.size(), fetched, inserted);
    }

    private List<JobListing> fetch(String keyword, String location, int maxAgeDays) {
        if (firecrawl.isEnabled()) {
            List<JobListing> results = cap(firecrawl.fetch(keyword, location, maxAgeDays));
            if (!results.isEmpty()) {
                return results;
            }
            log.warn("Firecrawl returned empty results for keyword='{}', falling back to other sources", keyword);
        }
        Map<String, JobListing> byUrl = new LinkedHashMap<>();
        merge(byUrl, irishJobs.fetch(keyword, location, maxAgeDays));
        merge(byUrl, jobsIe.fetch(keyword, location, maxAgeDays));
        merge(byUrl, indeed.fetch(keyword, location, maxAgeDays));
        return cap(new ArrayList<>(byUrl.values()));
    }

    private static void merge(Map<String, JobListing> byUrl, List<JobListing> listings) {
        if (listings == null) {
            return;
        }
        for (JobListing listing : listings) {
            if (listing == null) {
                continue;
            }
            byUrl.putIfAbsent(mergeKey(listing), listing);
        }
    }

    private static String mergeKey(JobListing listing) {
        String url = listing.getUrl() != null ? listing.getUrl() : "";
        if (url.isBlank()) {
            return listing.getTitle() + "|" + listing.getCompany();
        }
        return postingIdentity(url);
    }

    /**
     * Indeed view URLs differ only by {@code jk}. canonicalPostingUrl drops the query,
     * so the key is appended for this ingest only. The stored source URL is unchanged.
     */
    private static String postingIdentity(String url) {
        String key = indeedJobKey(url);
        String canonical = JobPostingFingerprint.canonicalPostingUrl(url);
        return key == null ? canonical : canonical + "?jk=" + key;
    }

    private static String indeedJobKey(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        try {
            URI uri = URI.create(url.trim());
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
            if (!"indeed.com".equals(host) && !"ie.indeed.com".equals(host)) {
                return null;
            }
            String query = uri.getRawQuery();
            if (query == null || query.isBlank()) {
                return null;
            }
            for (String part : query.split("&")) {
                int eq = part.indexOf('=');
                String name = eq >= 0 ? part.substring(0, eq) : part;
                if (!"jk".equals(name)) {
                    continue;
                }
                String value = eq >= 0 ? part.substring(eq + 1) : "";
                return value.isBlank() ? null : value;
            }
        } catch (IllegalArgumentException ignored) {
            return null;
        }
        return null;
    }

    private static List<JobListing> cap(List<JobListing> listings) {
        if (listings == null || listings.isEmpty()) {
            return List.of();
        }
        if (listings.size() <= LISTING_CAP) {
            return listings;
        }
        return List.copyOf(listings.subList(0, LISTING_CAP));
    }

    private boolean insertIfNew(JobListing listing) {
        if (listing == null || listing.getTitle() == null || listing.getCompany() == null) {
            return false;
        }
        String url = listing.getUrl() != null ? listing.getUrl() : "";
        String fingerprint = ingestFingerprint(listing.getTitle(), listing.getCompany(), url);
        if (jobs.findByFingerprint(fingerprint).isPresent()) {
            return false;
        }
        jobs.save(Job.builder()
                .title(listing.getTitle())
                .company(listing.getCompany())
                .location(listing.getLocation())
                .description(listing.getDescription())
                .sourceUrl(url)
                .sourceName(listing.getSource())
                .postedAt(listing.getPostedAt() != null ? listing.getPostedAt() : Instant.now())
                .scrapedAt(Instant.now())
                .fingerprint(fingerprint)
                .build());
        return true;
    }

    private static String ingestFingerprint(String title, String company, String url) {
        if (indeedJobKey(url) == null) {
            return JobPostingFingerprint.fingerprint(title, company, url);
        }
        String t = title == null ? "" : title.trim();
        String c = company == null ? "" : company.trim();
        return FingerprintUtil.fingerprint(t, c, postingIdentity(url));
    }

    public record IngestResult(int roles, int fetched, int inserted) {}
}
