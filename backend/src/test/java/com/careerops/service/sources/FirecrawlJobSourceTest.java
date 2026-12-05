package com.careerops.service.sources;

import com.careerops.model.Job;
import com.careerops.model.JobListing;
import com.careerops.model.UserProfile;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FirecrawlJobSourceTest {

    private static final String REAL_BODY =
            "Frontend Developer at Ryanair in Dublin. Build the booking UI with React and TypeScript. You will work with design and the API team on the passenger site.";

    @Test
    void dropsLoginWallAndKeepsARealPosting() {
        FakeFirecrawl fake = new FakeFirecrawl();
        fake.page("https://www.irishjobs.ie/job/1", "Sign in to see this job", "", "", "");
        fake.page("https://www.irishjobs.ie/job/2",
                "Frontend Developer at Ryanair in Dublin. Build the booking UI with React and TypeScript. You will work with design and the API team on the passenger site.",
                "Frontend Developer", "Ryanair", "Dublin");
        FirecrawlJobSource source = new FirecrawlJobSource(fake);
        List<JobListing> listings = source.fetch("Frontend Developer", "Ireland", 2);
        assertEquals(1, listings.size());
        assertEquals("Ryanair", listings.get(0).getCompany());
        assertEquals("Frontend Developer", listings.get(0).getTitle());
    }

    @Test
    void oneBadUrlDoesNotAbortTheRole() {
        FakeFirecrawl fake = new FakeFirecrawl();
        fake.fail("https://www.irishjobs.ie/job/missing",
                HttpClientErrorException.create(
                        HttpStatus.BAD_REQUEST, "bad", new HttpHeaders(), new byte[0], StandardCharsets.UTF_8));
        fake.page("https://www.irishjobs.ie/job/2", REAL_BODY, "Frontend Developer", "Ryanair", "Dublin");
        List<JobListing> listings = new FirecrawlJobSource(fake).fetch("Frontend Developer", "Ireland", 2);
        assertEquals(1, listings.size());
        assertEquals("Ryanair", listings.get(0).getCompany());
    }

    @Test
    void profileFetchDoesNotSearch() {
        FakeFirecrawl fake = new FakeFirecrawl();
        fake.page("https://www.irishjobs.ie/job/2", REAL_BODY, "Frontend Developer", "Ryanair", "Dublin");
        FirecrawlJobSource source = new FirecrawlJobSource(fake);
        UserProfile profile = UserProfile.builder()
                .targetRoles(new String[]{"Frontend Developer"})
                .build();
        assertTrue(source.fetch(profile).isEmpty());
        assertEquals(0, fake.searches);
    }

    @Test
    void companyPassKeepsADescribedMatchingJob() {
        FakeFirecrawl fake = new FakeFirecrawl();
        String careers = "https://careers.ryanair.com/";
        String posting = "https://careers.ryanair.com/job/1";
        String description = "x".repeat(80);
        FirecrawlJobSource source = new FirecrawlJobSource(fake, (company, url) -> {
            if (!"Ryanair".equals(company) || !careers.equals(url)) {
                return List.of();
            }
            return List.of(
                    Job.builder().title("Frontend Developer").company("Ryanair").location("Dublin")
                            .sourceUrl(posting).description(description).build(),
                    Job.builder().title("Cabin Crew").company("Ryanair").location("Dublin")
                            .sourceUrl("https://careers.ryanair.com/job/2").description(description).build(),
                    Job.builder().title("Frontend Developer").company("Ryanair").location("Dublin")
                            .sourceUrl("https://careers.ryanair.com/job/thin").description("too short").build(),
                    Job.builder().title("Frontend Developer").company("Elsewhere").location("Dublin")
                            .sourceUrl("https://evil.example/job").description(description).build());
        });
        List<JobListing> listings = source.fetch("Frontend Developer", "Ireland", 2);
        assertEquals(1, listings.size());
        assertEquals("Ryanair", listings.get(0).getCompany());
        assertEquals("Frontend Developer", listings.get(0).getTitle());
        assertEquals(JobPostingFingerprint.canonicalPostingUrl(posting), listings.get(0).getUrl());
        assertEquals(description, listings.get(0).getDescription());
        assertEquals("Firecrawl", listings.get(0).getSource());
        assertFalse(fake.scraped.contains(careers));
    }

    @Test
    void companyPassScrapesWhenJsoupDescriptionIsEmpty() {
        FakeFirecrawl fake = new FakeFirecrawl();
        String emptyCareers = "https://careers.ryanair.com/";
        String describedCareers = "https://www.aerlingus.com/careers/";
        String describedPosting = "https://www.aerlingus.com/careers/job/1";
        String description = "x".repeat(80);
        fake.scrapeOnly(emptyCareers, REAL_BODY, "Frontend Developer", "Ryanair", "Dublin");
        FirecrawlJobSource source = new FirecrawlJobSource(fake, (company, url) -> {
            if ("Ryanair".equals(company) && emptyCareers.equals(url)) {
                return List.of(Job.builder()
                        .title("Frontend Developer").company("Ryanair").location("Dublin")
                        .sourceUrl(emptyCareers).description("").build());
            }
            if ("Aer Lingus".equals(company) && describedCareers.equals(url)) {
                return List.of(Job.builder()
                        .title("Frontend Developer").company("Aer Lingus").location("Dublin")
                        .sourceUrl(describedPosting).description(description).build());
            }
            return List.of();
        });
        List<JobListing> listings = source.fetch("Frontend Developer", "Ireland", 2);
        assertEquals(1, Collections.frequency(fake.scraped, emptyCareers));
        assertFalse(fake.scraped.contains(describedCareers));
        JobListing ryanair = listings.stream()
                .filter(listing -> "Ryanair".equals(listing.getCompany()))
                .findFirst()
                .orElseThrow();
        assertEquals("Frontend Developer", ryanair.getTitle());
        assertEquals(REAL_BODY, ryanair.getDescription());
        assertEquals(JobPostingFingerprint.canonicalPostingUrl(emptyCareers), ryanair.getUrl());
        assertTrue(listings.stream().anyMatch(listing ->
                "Aer Lingus".equals(listing.getCompany())
                        && description.equals(listing.getDescription())
                        && JobPostingFingerprint.canonicalPostingUrl(describedPosting).equals(listing.getUrl())));
    }

    @Test
    void keepsIndeedJobKeyInApplyUrl() {
        FakeFirecrawl fake = new FakeFirecrawl();
        String first = "https://ie.indeed.com/viewjob?jk=abc123def456";
        String second = "https://ie.indeed.com/viewjob?jk=xyz789uvw012";
        fake.page(first, REAL_BODY, "Frontend Developer", "Ryanair", "Dublin");
        fake.page(second, REAL_BODY, "Frontend Developer", "Ryanair", "Dublin");
        List<JobListing> listings = new FirecrawlJobSource(fake).fetch("Frontend Developer", "Ireland", 2);
        assertEquals(2, listings.size());
        assertEquals(first, listings.get(0).getUrl());
        assertEquals(second, listings.get(1).getUrl());
    }

    @Test
    void irishJobsTenDigitIdStaysOnIrishJobs() {
        FakeFirecrawl fake = new FakeFirecrawl();
        String url = "https://www.irishjobs.ie/job/1234567890";
        fake.page(url, REAL_BODY, "Frontend Developer", "Ryanair", "Dublin");
        List<JobListing> listings = new FirecrawlJobSource(fake).fetch("Frontend Developer", "Ireland", 2);
        assertEquals(1, listings.size());
        assertEquals(url, listings.get(0).getUrl());
        assertFalse(listings.get(0).getUrl().contains("linkedin.com"));
    }

    @Test
    void dropsLinkedInUnlessJobView() {
        FakeFirecrawl fake = new FakeFirecrawl();
        fake.page("https://www.linkedin.com/jobs/search/?keywords=frontend",
                REAL_BODY, "Frontend Developer", "Ryanair", "Dublin");
        fake.page("https://www.linkedin.com/jobs/view/12345678",
                REAL_BODY, "Frontend Developer", "Ryanair", "Dublin");
        fake.page("https://example.com/job/9",
                REAL_BODY, "Frontend Developer", "Ryanair", "Dublin");
        List<JobListing> listings = new FirecrawlJobSource(fake).fetch("Frontend Developer", "Ireland", 2);
        assertEquals(1, listings.size());
        assertEquals("https://www.linkedin.com/jobs/view/12345678", listings.get(0).getUrl());
    }

    @Test
    void companyPassDoesNotFirecrawlANinthCompanyPage() {
        FakeFirecrawl fake = new FakeFirecrawl();
        new FirecrawlJobSource(fake, (company, url) -> List.of())
                .fetch("Frontend Developer", "Ireland", 2);
        assertEquals(8, fake.scraped.size());
        assertTrue(fake.scraped.contains("https://careers.ryanair.com/"));
        assertFalse(fake.scraped.contains("https://jobs.apple.com/en-ie/search#&t=1&so=&l=Dublin"));
    }

    /**
     * Package stand-in for {@link FirecrawlApi}. The body string is both markdown
     * (login-wall scan) and the JSON description, matching the brief's five-arg fixture.
     */
    static final class FakeFirecrawl implements FirecrawlApi {
        private final Map<String, FirecrawlClient.ScrapedPage> pages = new LinkedHashMap<>();
        private final Set<String> searchable = new LinkedHashSet<>();
        private final Map<String, RuntimeException> errors = new LinkedHashMap<>();
        private final List<String> scraped = new ArrayList<>();
        private int searches;

        void page(String url, String markdown, String title, String company, String location) {
            pages.put(url, new FirecrawlClient.ScrapedPage(markdown, title, company, location, markdown));
            searchable.add(url);
        }

        /** Company-pass fallback only. Not returned by search, so the board pass cannot scrape it first. */
        void scrapeOnly(String url, String markdown, String title, String company, String location) {
            pages.put(url, new FirecrawlClient.ScrapedPage(markdown, title, company, location, markdown));
        }

        void fail(String url, RuntimeException error) {
            errors.put(url, error);
        }

        @Override
        public boolean enabled() {
            return true;
        }

        @Override
        public List<String> searchUrls(String query, int limit) {
            searches++;
            LinkedHashSet<String> urls = new LinkedHashSet<>();
            urls.addAll(errors.keySet());
            urls.addAll(searchable);
            if (limit <= 0) {
                return List.of();
            }
            return urls.stream().limit(limit).toList();
        }

        @Override
        public Optional<FirecrawlClient.ScrapedPage> scrape(String url) {
            scraped.add(url);
            RuntimeException error = errors.get(url);
            if (error != null) {
                throw error;
            }
            return Optional.ofNullable(pages.get(url));
        }
    }
}
