package com.careerops.service.sources;

import com.careerops.model.Job;
import com.careerops.model.JobListing;
import com.careerops.model.UserProfile;
import com.careerops.service.RoleFamily;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientResponseException;

import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Verified Ireland listings from Firecrawl. At most 10 per role fetch.
 * Board sites are searched in order, then employer career pages share that same cap.
 */
@Component
public class FirecrawlJobSource implements JobSource {

    private static final Logger log = LoggerFactory.getLogger(FirecrawlJobSource.class);
    private static final int MAX_LISTINGS = 10;
    private static final int MAX_COMPANY_SCRAPES = 8;
    private static final List<String> COMPANY_SCRAPE_FIRST = List.of(
            "Ryanair", "Aer Lingus", "DAA", "Avolon", "SMBC Aviation");
    private static final String[] SITE_LIMITS = {
            "site:irishjobs.ie",
            "site:www.jobs.ie",
            "site:ie.indeed.com",
            "site:linkedin.com/jobs/view"
    };
    private static final Set<String> CAREER_HOSTS = careerHosts();

    private final FirecrawlApi client;
    private final CompanyScraper companies;

    @Autowired
    public FirecrawlJobSource(FirecrawlClient client, JsoupCompanySource companies) {
        this(client, companies::scrapeCompanyPage);
    }

    /** Test seam: no live career-page HTTP. Production uses the Spring constructor. */
    FirecrawlJobSource(FirecrawlApi client) {
        this(client, (company, url) -> List.of());
    }

    FirecrawlJobSource(FirecrawlApi client, CompanyScraper companies) {
        this.client = client;
        this.companies = companies;
    }

    @Override
    public String name() {
        return "Firecrawl";
    }

    @Override
    public boolean isEnabled() {
        return client.enabled();
    }

    /**
     * Per-user delivery must not spend Firecrawl credits. The ingest calls
     * {@link #fetch(String, String, int)} once per role.
     */
    @Override
    public List<Job> fetch(UserProfile profile) {
        return List.of();
    }

    @Override
    public List<JobListing> fetch(String keyword, String location, int maxAgeDays) {
        List<JobListing> out = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        Set<String> tried = new LinkedHashSet<>();
        // Scraped pages have no posted date, so maxAgeDays is not applied.
        for (String site : SITE_LIMITS) {
            if (out.size() >= MAX_LISTINGS) {
                break;
            }
            // ponytail: search window is the cap (10). Walls inside that window are dropped; the next site is the wider net.
            for (String url : search(keyword + " " + location + " " + site)) {
                if (out.size() >= MAX_LISTINGS) {
                    break;
                }
                if (url == null || url.isBlank() || !tried.add(url)) {
                    continue;
                }
                add(out, seen, fromScrape(url));
            }
        }
        if (out.size() < MAX_LISTINGS) {
            companyPass(keyword, out, seen, tried);
        }
        return List.copyOf(out);
    }

    private List<String> search(String query) {
        try {
            List<String> urls = client.searchUrls(query, MAX_LISTINGS);
            return urls == null ? List.of() : urls;
        } catch (RestClientResponseException ex) {
            log.warn("Firecrawl search failed status={}", ex.getStatusCode().value());
            return List.of();
        }
    }

    private JobListing fromScrape(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }
        Optional<FirecrawlClient.ScrapedPage> page;
        try {
            page = client.scrape(url);
        } catch (RestClientResponseException ex) {
            log.warn("Firecrawl scrape failed status={} url={}", ex.getStatusCode().value(), url);
            return null;
        }
        if (page == null || page.isEmpty()) {
            return null;
        }
        FirecrawlClient.ScrapedPage scraped = page.get();
        return verify(url, scraped.markdown(), scraped.title(), scraped.company(),
                scraped.location(), scraped.description());
    }

    private void companyPass(String keyword, List<JobListing> out, Set<String> seen, Set<String> tried) {
        int companyScrapes = 0;
        for (var entry : orderedCareerPages()) {
            if (out.size() >= MAX_LISTINGS) {
                return;
            }
            String careersUrl = entry.getValue();
            List<Job> jobs = companies.scrape(entry.getKey(), careersUrl);
            if (keepCompanyRows(keyword, jobs, careersUrl, out, seen)) {
                continue;
            }
            if (out.size() >= MAX_LISTINGS) {
                return;
            }
            if (companyScrapes >= MAX_COMPANY_SCRAPES) {
                continue;
            }
            if (careersUrl == null || careersUrl.isBlank() || !tried.add(careersUrl)) {
                continue;
            }
            companyScrapes++;
            JobListing listing = fromScrape(careersUrl);
            if (listing != null && RoleFamily.matches(listing.getTitle(), new String[]{keyword})) {
                add(out, seen, listing);
            }
        }
    }

    /** Priority employers first, then the rest of the career-page map. */
    private static List<Map.Entry<String, String>> orderedCareerPages() {
        Map<String, String> pages = JsoupCompanySource.careerPages();
        List<Map.Entry<String, String>> ordered = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        for (String name : COMPANY_SCRAPE_FIRST) {
            String url = pages.get(name);
            if (url != null && seen.add(name)) {
                ordered.add(Map.entry(name, url));
            }
        }
        for (Map.Entry<String, String> entry : pages.entrySet()) {
            if (seen.add(entry.getKey())) {
                ordered.add(entry);
            }
        }
        return ordered;
    }

    /** True when a Jsoup row is kept. Empty or all-rejected rows are nothing useful. */
    private boolean keepCompanyRows(String keyword, List<Job> jobs, String careersUrl,
                                    List<JobListing> out, Set<String> seen) {
        if (jobs == null || jobs.isEmpty()) {
            return false;
        }
        boolean kept = false;
        for (Job job : jobs) {
            if (out.size() >= MAX_LISTINGS) {
                break;
            }
            if (job == null || !RoleFamily.matches(job.getTitle(), new String[]{keyword})) {
                continue;
            }
            String url = job.getSourceUrl();
            if (url == null || url.isBlank()) {
                url = careersUrl;
            }
            JobListing listing = verify(url, null, job.getTitle(), job.getCompany(),
                    job.getLocation(), job.getDescription());
            if (listing == null) {
                continue;
            }
            kept = true;
            add(out, seen, listing);
        }
        return kept;
    }

    private JobListing verify(String url, String markdown, String title, String company,
                              String location, String description) {
        if (!allowed(url)) {
            return null;
        }
        if (markdown != null) {
            String lower = markdown.toLowerCase(Locale.ROOT);
            if (lower.contains("sign in to see") || lower.contains("login to view")) {
                return null;
            }
        }
        if (description == null || description.trim().length() < 80) {
            return null;
        }
        if (blank(title) || blank(company)) {
            return null;
        }
        JobListing listing = new JobListing();
        listing.setTitle(title);
        listing.setCompany(company);
        listing.setLocation(location);
        listing.setDescription(description);
        listing.setUrl(applyUrl(url));
        listing.setSource(name());
        return listing;
    }

    /**
     * Apply URL and dedupe key. LinkedIn {@code /jobs/view/} may use the canonical view URL.
     * Every other allowed host keeps the original https URL: fragment dropped, query kept.
     * IrishJobs, Jobs.ie, Indeed, and employer hosts are never rewritten to LinkedIn.
     */
    private static String applyUrl(String url) {
        String trimmed = url.trim();
        URI uri = URI.create(trimmed);
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
        String path = uri.getPath() == null ? "" : uri.getPath();
        if (hostIs(host, "linkedin.com") && path.startsWith("/jobs/view/")) {
            return JobPostingFingerprint.canonicalPostingUrl(trimmed);
        }
        int hash = trimmed.indexOf('#');
        return hash >= 0 ? trimmed.substring(0, hash) : trimmed;
    }

    private void add(List<JobListing> out, Set<String> seen, JobListing listing) {
        if (listing == null || out.size() >= MAX_LISTINGS) {
            return;
        }
        if (listing.getUrl() == null || listing.getUrl().isBlank()) {
            return;
        }
        if (seen.add(listing.getUrl())) {
            out.add(listing);
        }
    }

    private static boolean allowed(String url) {
        URI uri;
        try {
            uri = URI.create(url.trim());
        } catch (IllegalArgumentException ex) {
            return false;
        }
        String scheme = uri.getScheme();
        if (scheme == null
                || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
            return false;
        }
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            return false;
        }
        host = host.toLowerCase(Locale.ROOT);
        if (hostIs(host, "linkedin.com")) {
            String path = uri.getPath() == null ? "" : uri.getPath();
            return path.startsWith("/jobs/view/");
        }
        if (hostIs(host, "irishjobs.ie") || hostIs(host, "jobs.ie")
                || hostIs(host, "indeed.com") || hostIs(host, "ie.indeed.com")) {
            return true;
        }
        for (String careerHost : CAREER_HOSTS) {
            if (hostIs(host, careerHost)) {
                return true;
            }
        }
        return false;
    }

    private static boolean hostIs(String host, String allowedHost) {
        return host.equals(allowedHost) || host.endsWith("." + allowedHost);
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

    private static Set<String> careerHosts() {
        Set<String> hosts = new LinkedHashSet<>();
        for (String url : JsoupCompanySource.careerPages().values()) {
            if (url == null || url.isBlank()) {
                continue;
            }
            try {
                String host = URI.create(url.trim()).getHost();
                if (host != null && !host.isBlank()) {
                    hosts.add(host.toLowerCase(Locale.ROOT));
                }
            } catch (IllegalArgumentException ex) {
                log.warn("Skipping career page with an unusable URL");
            }
        }
        return Set.copyOf(hosts);
    }

    @FunctionalInterface
    interface CompanyScraper {
        List<Job> scrape(String company, String careersUrl);
    }
}
