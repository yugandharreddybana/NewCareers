package com.careerops.service.sources.company;

import com.careerops.model.Job;
import com.careerops.service.sources.FingerprintUtil;
import com.careerops.service.sources.FirecrawlClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Company careers listing scrape via Firecrawl (replaces the old Playwright sidecar).
 */
@Component
public class FirecrawlCareerClient {

    private static final Logger log = LoggerFactory.getLogger(FirecrawlCareerClient.class);

    private final FirecrawlClient firecrawl;

    public FirecrawlCareerClient(FirecrawlClient firecrawl) {
        this.firecrawl = firecrawl;
    }

    public boolean isEnabled() {
        return firecrawl.enabled();
    }

    public List<Job> fetch(String company, String careersUrl) {
        if (!isEnabled() || careersUrl == null || careersUrl.isBlank()) {
            return List.of();
        }
        List<Job> out = new ArrayList<>();
        try {
            for (FirecrawlClient.JobRow row : firecrawl.scrapeJobListings(careersUrl)) {
                String title = row.title() == null ? "" : row.title().trim();
                if (title.length() < 4) {
                    continue;
                }
                String location = row.location() == null ? "" : row.location().trim();
                String jobUrl = row.url() == null ? "" : row.url().trim();
                Job j = Job.builder()
                        .title(title)
                        .company(company)
                        .location(location.isBlank() ? "Ireland" : location)
                        .sourceUrl(jobUrl.isBlank() ? careersUrl : jobUrl)
                        .sourceName(AtsApiCompanyAdapter.SOURCE_NAME)
                        .currency("EUR")
                        .postedAt(Instant.now())
                        .build();
                j.setFingerprint(FingerprintUtil.of(j.getCompany(), j.getTitle(), j.getLocation()));
                out.add(j);
            }
        } catch (Exception e) {
            log.debug("Firecrawl careers scrape failed for {}: {}", company, e.getMessage());
        }
        return out;
    }
}
