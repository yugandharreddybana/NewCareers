package com.careerops.service.sources;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

class FirecrawlClientTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    @Test
    void enabled_falseWhenKeyBlank() {
        assertThat(new FirecrawlClient(null, "https://api.firecrawl.dev").enabled()).isFalse();
        assertThat(new FirecrawlClient("", "https://api.firecrawl.dev").enabled()).isFalse();
        assertThat(new FirecrawlClient("   ", "https://api.firecrawl.dev").enabled()).isFalse();
    }

    @Test
    void enabled_trueWhenKeyPresent() {
        assertThat(new FirecrawlClient("fc-test", "https://api.firecrawl.dev").enabled()).isTrue();
    }

    @Test
    void pageFrom_keepsMarkdownAndJsonFields() throws Exception {
        JsonNode root = MAPPER.readTree("""
                {
                  "data": {
                    "markdown": "Frontend Developer at Ryanair",
                    "json": {
                      "title": "Frontend Developer",
                      "company": "Ryanair",
                      "location": "Dublin",
                      "description": "Build the booking UI"
                    }
                  }
                }
                """);

        Optional<FirecrawlClient.ScrapedPage> page = FirecrawlClient.pageFrom(root);
        assertThat(page).isPresent();
        assertThat(page.get().markdown()).isEqualTo("Frontend Developer at Ryanair");
        assertThat(page.get().title()).isEqualTo("Frontend Developer");
        assertThat(page.get().company()).isEqualTo("Ryanair");
        assertThat(page.get().location()).isEqualTo("Dublin");
        assertThat(page.get().description()).isEqualTo("Build the booking UI");
    }

    @Test
    void urlsFrom_readsFirstWebUrl() throws Exception {
        JsonNode root = MAPPER.readTree("""
                {
                  "data": {
                    "web": [ { "url": "https://www.irishjobs.ie/job/example" } ],
                    "news": [ { "url": "https://example.com/ignored" } ]
                  }
                }
                """);

        assertThat(FirecrawlClient.urlsFrom(root))
                .containsExactly("https://www.irishjobs.ie/job/example");
    }

    @Test
    void urlsFrom_missingWebArray_isEmpty() throws Exception {
        JsonNode root = MAPPER.readTree("""
                { "data": { "news": [ { "url": "https://example.com/ignored" } ] } }
                """);

        assertThat(FirecrawlClient.urlsFrom(root)).isEmpty();
    }

    @Test
    void jobRowsFrom_readsCareersListingJobs() throws Exception {
        JsonNode root = MAPPER.readTree("""
                {
                  "data": {
                    "json": {
                      "jobs": [
                        { "title": "Software Engineer", "location": "Dublin", "url": "https://example.com/jobs/1" },
                        { "title": "ab", "location": "Cork", "url": "https://example.com/jobs/2" },
                        { "title": "Staff Engineer", "location": "", "url": "" }
                      ]
                    }
                  }
                }
                """);

        assertThat(FirecrawlClient.jobRowsFrom(root))
                .extracting(FirecrawlClient.JobRow::title)
                .containsExactly("Software Engineer", "Staff Engineer");
    }
}
