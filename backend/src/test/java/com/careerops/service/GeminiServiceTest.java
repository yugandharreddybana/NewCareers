package com.careerops.service;

import com.careerops.dto.LlmJsonResult;
import com.careerops.exception.AiExecutionException;
import com.careerops.exception.AiExecutionException.ErrorKind;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.env.MockEnvironment;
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
class GeminiServiceTest {

    @Mock TokenUsageService tokenUsageService;
    @Mock UserConsentService consentService;

    private GeminiService createService(String endpoint) {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("dev");
        GeminiService svc = new GeminiService(
                RestClient.builder(),
                "gemini-live-test-key",
                "gemini-1.5-flash",
                endpoint,
                false,
                env,
                new ObjectMapper(),
                tokenUsageService,
                consentService,
                new SimpleMeterRegistry());
        ReflectionTestUtils.setField(svc, "enabled", true);
        ReflectionTestUtils.setField(svc, "connectTimeoutMs", 1000);
        ReflectionTestUtils.setField(svc, "readTimeoutMs", 1000);
        svc.init();
        return svc;
    }

    @Test
    void generateJsonWithUsage_parsesJsonAndUsageWithoutPrematureRecording() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            server.createContext("/models", ex -> {
                byte[] resp = """
                        {
                          "candidates": [{"content": {"parts": [{"text": "{\\"ok\\": true}"}]}}],
                          "usageMetadata": {"promptTokenCount": 90, "candidatesTokenCount": 30, "totalTokenCount": 120}
                        }
                        """.getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", "application/json");
                ex.sendResponseHeaders(200, resp.length);
                try (OutputStream os = ex.getResponseBody()) {
                    os.write(resp);
                }
            });
            server.start();

            GeminiService service = createService("http://127.0.0.1:" + server.getAddress().getPort() + "/models");
            assertThat(service.isConfigured()).isTrue();

            LlmJsonResult res = service.generateJsonWithUsage("sys", "usr", UUID.randomUUID(), "cover-letter");
            assertThat(res.json().path("ok").asBoolean()).isTrue();
            assertThat(res.totalTokens()).isEqualTo(120);
            assertThat(res.usage().provider()).isEqualTo("gemini");
            verify(tokenUsageService, never()).record(any(), anyString(), anyString(), anyInt(), anyInt(), anyDouble());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void generateJsonWithUsage_http500_throwsInsteadOfReturningErrorString() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            server.createContext("/models", ex -> {
                byte[] resp = "{\"error\":\"boom\"}".getBytes(StandardCharsets.UTF_8);
                ex.sendResponseHeaders(500, resp.length);
                try (OutputStream os = ex.getResponseBody()) {
                    os.write(resp);
                }
            });
            server.start();

            GeminiService service = createService("http://127.0.0.1:" + server.getAddress().getPort() + "/models");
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
    void generateJsonWithUsage_timeout_throwsTimeoutException() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        try {
            server.createContext("/models", ex -> {
                try {
                    Thread.sleep(2000);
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

            GeminiService service = createService("http://127.0.0.1:" + server.getAddress().getPort() + "/models");
            assertThatThrownBy(() -> service.generateJsonWithUsage("sys", "usr", UUID.randomUUID(), "cover-letter"))
                    .isInstanceOf(AiExecutionException.class)
                    .satisfies(e -> assertThat(((AiExecutionException) e).getKind())
                            .isEqualTo(ErrorKind.TIMEOUT));
        } finally {
            server.stop(0);
        }
    }
}
