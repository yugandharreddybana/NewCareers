package com.careerops.service;

import com.careerops.model.Job;
import com.careerops.model.JobListing;
import com.careerops.model.UserProfile;
import com.careerops.repository.JobRepository;
import com.careerops.repository.UserProfileRepository;
import com.careerops.service.sources.FirecrawlJobSource;
import com.careerops.service.sources.IndeedRssSource;
import com.careerops.service.sources.IrishJobsSource;
import com.careerops.service.sources.JobPostingFingerprint;
import com.careerops.service.sources.JobsIeSource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Writes shared {@code careerops.jobs} rows once per distinct role.
 * Does not create user-job rows and does not call NVIDIA.
 */
@Service
public class UnifiedJobIngestService {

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

    // ponytail: one transaction covers the scrapes. Ceiling is a DB connection held for every query's HTTP; split fetch and persist if that stalls the pool.
    @Transactional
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
            return cap(firecrawl.fetch(keyword, location, maxAgeDays));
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
        return JobPostingFingerprint.canonicalPostingUrl(url);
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
        String fingerprint = JobPostingFingerprint.fingerprint(listing.getTitle(), listing.getCompany(), url);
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

    public record IngestResult(int roles, int fetched, int inserted) {}
}
