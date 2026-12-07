package com.careerops.service;

import com.careerops.dto.LlmJsonResult;
import com.careerops.exception.AiExecutionException;
import com.careerops.exception.AiExecutionException.ErrorKind;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestClient;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class ClaudeDirectServiceTest {

    @Mock TokenUsageService tokenUsageService;
    @Mock UserConsentService consentService;

    private ClaudeDirectService service;

    @BeforeEach
    void setUp() {
        service = new ClaudeDirectService(
                RestClient.builder(),
                new ObjectMapper(),
                tokenUsageService,
                consentService,
                new SimpleMeterRegistry());
        ReflectionTestUtils.setField(service, "apiKey", "sk-ant-test-key");
        ReflectionTestUtils.setField(service, "model", "claude-sonnet-test");
        ReflectionTestUtils.setField(service, "maxTokens", 6144);
        ReflectionTestUtils.setField(service, "timeoutSeconds", 2);
        ReflectionTestUtils.setField(service, "connectTimeoutMs", 1000);
    }

    @Test
    void generateJsonWithUsage_parsesJsonAndUsageWithoutPrematureRecording() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            server.createContext("/v1/messages", ex -> {
                byte[] resp = """
                        {
                          "content": [{"type": "text", "text": "{\\"letter\\": \\"Hello hiring manager.\\"}"}],
                          "usage": {"input_tokens": 140, "output_tokens": 60}
                        }
                        """.getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", "application/json");
                ex.sendResponseHeaders(200, resp.length);
                try (OutputStream os = ex.getResponseBody()) {
                    os.write(resp);
                }
            });
            server.start();

            ReflectionTestUtils.setField(service, "baseUrl",
                    "http://127.0.0.1:" + server.getAddress().getPort());
            service.init();

            LlmJsonResult res = service.generateJsonWithUsage("sys", "usr", UUID.randomUUID(), "cover-letter");
            assertThat(res.json().path("letter").asText()).isEqualTo("Hello hiring manager.");
            assertThat(res.totalTokens()).isEqualTo(200);
            assertThat(res.usage().provider()).isEqualTo("claude");
            assertThat(res.usage().inputTokens()).isEqualTo(140);
            assertThat(res.usage().outputTokens()).isEqualTo(60);
            verify(tokenUsageService, never()).record(any(), anyString(), anyString(), anyInt(), anyInt(), anyDouble());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void generateJsonWithUsage_401_throwsInsteadOfReturningErrorJsonString() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            server.createContext("/v1/messages", ex -> {
                byte[] resp = "{\"error\":\"unauthorized\"}".getBytes(StandardCharsets.UTF_8);
                ex.sendResponseHeaders(401, resp.length);
                try (OutputStream os = ex.getResponseBody()) {
                    os.write(resp);
                }
            });
            server.start();

            ReflectionTestUtils.setField(service, "baseUrl",
                    "http://127.0.0.1:" + server.getAddress().getPort() + "/v1/messages");
            service.init();

            assertThatThrownBy(() -> service.generateJsonWithUsage("sys", "usr", UUID.randomUUID(), "cover-letter"))
                    .isInstanceOf(AiExecutionException.class)
                    .satisfies(e -> assertThat(((AiExecutionException) e).getKind())
                            .isEqualTo(ErrorKind.PROVIDER_UNAVAILABLE));

            verify(tokenUsageService, never()).record(any(), anyString(), anyString(), anyInt(), anyInt(), anyDouble());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void generateJsonWithUsage_slowServer_triggersReadTimeout() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            server.createContext("/v1/messages", ex -> {
                try {
                    Thread.sleep(2500);
                } catch (InterruptedException ignored) {
                    Thread.currentThread().interrupt();
                }
                byte[] resp = "{}".getBytes(StandardCharsets.UTF_8);
                ex.sendResponseHeaders(200, resp.length);
                try (OutputStream os = ex.getResponseBody()) {
                    os.write(resp);
                }
            });
            server.start();

            ReflectionTestUtils.setField(service, "timeoutSeconds", 1);
            ReflectionTestUtils.setField(service, "baseUrl",
                    "http://127.0.0.1:" + server.getAddress().getPort());
            service.init();

            assertThatThrownBy(() -> service.generateJsonWithUsage("sys", "usr", UUID.randomUUID(), "cover-letter"))
                    .isInstanceOf(AiExecutionException.class)
                    .satisfies(e -> assertThat(((AiExecutionException) e).getKind())
                            .isEqualTo(ErrorKind.TIMEOUT));
        } finally {
            server.stop(0);
        }
    }
}
