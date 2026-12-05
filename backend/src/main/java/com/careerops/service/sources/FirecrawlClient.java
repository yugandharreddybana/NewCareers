package com.careerops.service.sources;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Search and scrape used by {@link FirecrawlJobSource}. Tests fake this instead of
 * extending {@link FirecrawlClient}, whose constructor needs Spring values.
 * {@code enabled()} defaults to true; the real client overrides it from the API key.
 */
interface FirecrawlApi {

    default boolean enabled() {
        return true;
    }

    List<String> searchUrls(String query, int limit);

    Optional<FirecrawlClient.ScrapedPage> scrape(String url);

    /** Careers listing page → multiple job rows. Default empty for test fakes. */
    default List<FirecrawlClient.JobRow> scrapeJobListings(String url) {
        return List.of();
    }
}

/**
 * Firecrawl v2 search and scrape. One attempt per call. 401, 402, 429, and 5xx
 * return empty so the ingest loop can move to the next URL.
 */
@Component
public class FirecrawlClient implements FirecrawlApi {

    private static final Logger log = LoggerFactory.getLogger(FirecrawlClient.class);
    private static final int TIMEOUT_MS = 20_000;

    private final String apiKey;
    private final ObjectMapper mapper = new ObjectMapper();
    private final RestClient restClient;

    public FirecrawlClient(
            @Value("${firecrawl.api-key:}") String apiKey,
            @Value("${firecrawl.base-url:https://api.firecrawl.dev}") String baseUrl) {
        this.apiKey = apiKey;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(TIMEOUT_MS);
        factory.setReadTimeout(TIMEOUT_MS);
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .requestFactory(factory)
                .build();
    }

    @Override
    public boolean enabled() {
        return apiKey != null && !apiKey.isBlank();
    }

    @Override
    public List<String> searchUrls(String query, int limit) {
        if (!enabled()) {
            return List.of();
        }
        ObjectNode body = mapper.createObjectNode();
        body.put("query", query);
        body.put("limit", limit);
        ArrayNode sources = body.putArray("sources");
        sources.addObject().put("type", "web");
        return post("/v2/search", body).map(FirecrawlClient::urlsFrom).orElse(List.of());
    }

    @Override
    public Optional<ScrapedPage> scrape(String url) {
        if (!enabled() || url == null || url.isBlank()) {
            return Optional.empty();
        }
        ObjectNode schema = mapper.createObjectNode();
        schema.put("type", "object");
        ObjectNode properties = schema.putObject("properties");
        for (String field : List.of("title", "company", "location", "description")) {
            properties.putObject(field).put("type", "string");
        }
        return postScrape(url, schema).flatMap(FirecrawlClient::pageFrom);
    }

    @Override
    public List<JobRow> scrapeJobListings(String url) {
        if (!enabled() || url == null || url.isBlank()) {
            return List.of();
        }
        ObjectNode item = mapper.createObjectNode();
        item.put("type", "object");
        ObjectNode itemProps = item.putObject("properties");
        for (String field : List.of("title", "location", "url")) {
            itemProps.putObject(field).put("type", "string");
        }
        ObjectNode schema = mapper.createObjectNode();
        schema.put("type", "object");
        ObjectNode properties = schema.putObject("properties");
        ObjectNode jobs = properties.putObject("jobs");
        jobs.put("type", "array");
        jobs.set("items", item);
        return postScrape(url, schema).map(FirecrawlClient::jobRowsFrom).orElse(List.of());
    }

    private Optional<JsonNode> postScrape(String url, ObjectNode schema) {
        ObjectNode jsonFormat = mapper.createObjectNode();
        jsonFormat.put("type", "json");
        jsonFormat.set("schema", schema);
        ArrayNode formats = mapper.createArrayNode();
        formats.add("markdown");
        formats.add(jsonFormat);
        ObjectNode body = mapper.createObjectNode();
        body.put("url", url);
        body.set("formats", formats);
        body.put("onlyMainContent", true);
        return post("/v2/scrape", body);
    }

    static List<String> urlsFrom(JsonNode root) {
        if (root == null) {
            return List.of();
        }
        JsonNode web = root.path("data").path("web");
        if (!web.isArray()) {
            return List.of();
        }
        List<String> urls = new ArrayList<>();
        for (JsonNode item : web) {
            String url = textOrNull(item.get("url"));
            if (url != null && !url.isBlank()) {
                urls.add(url);
            }
        }
        return urls;
    }

    static Optional<ScrapedPage> pageFrom(JsonNode root) {
        if (root == null) {
            return Optional.empty();
        }
        JsonNode data = root.get("data");
        if (data == null || !data.isObject()) {
            return Optional.empty();
        }
        JsonNode json = data.path("json");
        return Optional.of(new ScrapedPage(
                textOrNull(data.get("markdown")),
                textOrNull(json.get("title")),
                textOrNull(json.get("company")),
                textOrNull(json.get("location")),
                textOrNull(json.get("description"))));
    }

    static List<JobRow> jobRowsFrom(JsonNode root) {
        if (root == null) {
            return List.of();
        }
        JsonNode jobs = root.path("data").path("json").path("jobs");
        if (!jobs.isArray()) {
            return List.of();
        }
        List<JobRow> out = new ArrayList<>();
        for (JsonNode row : jobs) {
            String title = textOrNull(row.get("title"));
            if (title == null || title.isBlank()) {
                continue;
            }
            out.add(new JobRow(
                    title.trim(),
                    textOrNull(row.get("location")),
                    textOrNull(row.get("url"))));
        }
        return out;
    }

    public record ScrapedPage(String markdown, String title, String company, String location, String description) {
    }

    public record JobRow(String title, String location, String url) {
    }

    private Optional<JsonNode> post(String path, ObjectNode body) {
        try {
            String raw = restClient.post()
                    .uri(path)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                    .body(body.toString())
                    .retrieve()
                    .body(String.class);
            if (raw == null || raw.isBlank()) {
                return Optional.empty();
            }
            return Optional.of(mapper.readTree(raw));
        } catch (RestClientResponseException ex) {
            int status = ex.getStatusCode().value();
            if (status == 401 || status == 402 || status == 429 || status >= 500) {
                log.warn("Firecrawl {} failed status={}", path, status);
                return Optional.empty();
            }
            throw ex;
        } catch (ResourceAccessException ex) {
            log.warn("Firecrawl {} timed out or was unreachable", path);
            return Optional.empty();
        } catch (JsonProcessingException ex) {
            log.warn("Firecrawl {} returned non-JSON", path);
            return Optional.empty();
        }
    }

    private static String textOrNull(JsonNode node) {
        if (node == null || node.isNull() || node.isMissingNode() || !node.isTextual()) {
            return null;
        }
        return node.asText();
    }
}
