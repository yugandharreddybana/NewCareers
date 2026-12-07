package com.careerops.service;

import com.careerops.dto.LlmJsonResult;
import com.careerops.dto.LlmTokenUsage;
import com.careerops.exception.AiExecutionException;
import com.careerops.exception.AiExecutionException.ErrorKind;
import com.careerops.exception.ApiException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AiProviderRouterFailoverTest {

    @Mock NvidiaService nvidia;
    @Mock GeminiService gemini;
    @Mock ClaudeDirectService claudeDirect;
    @Mock UserConsentService consentService;

    private AiProviderMetricsService metrics;
    private AiProviderRouter router;
    private final ObjectMapper mapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        metrics = new AiProviderMetricsService();
        router = new AiProviderRouter(
                metrics, nvidia, gemini, claudeDirect, consentService, new SimpleMeterRegistry());
        lenient().when(nvidia.isConfigured()).thenReturn(true);
        lenient().when(gemini.isConfigured()).thenReturn(true);
        lenient().when(claudeDirect.isConfigured()).thenReturn(true);
    }

    @Test
    void routeJsonWithFailover_nvidiaTimeout_gemini500_claudeSucceeds() throws Exception {
        UUID userId = UUID.randomUUID();
        when(nvidia.generateJsonWithUsage("sys", "usr", userId, "cover-letter"))
                .thenThrow(new AiExecutionException(ErrorKind.TIMEOUT, "NVIDIA timed out"));
        when(gemini.generateJsonWithUsage("sys", "usr", userId, "cover-letter"))
                .thenThrow(new AiExecutionException(ErrorKind.PROVIDER_UNAVAILABLE, "Gemini 500"));

        var claudeJson = mapper.readTree("{\"letter\":\"Claude saved the day\"}");
        when(claudeDirect.generateJsonWithUsage("sys", "usr", userId, "cover-letter"))
                .thenReturn(new LlmJsonResult(
                        claudeJson, new LlmTokenUsage("claude", "claude-sonnet", 100, 80, 180, 0.002)));

        LlmJsonResult res = router.routeJsonWithFailover("cover-letter", "sys", "usr", userId);

        assertThat(res.json().path("letter").asText()).isEqualTo("Claude saved the day");
        assertThat(res.totalTokens()).isEqualTo(180);
        assertThat(metrics.consecutiveFailures(AiProviderRouter.PROVIDER_NVIDIA)).isEqualTo(1);
        assertThat(metrics.consecutiveFailures(AiProviderRouter.PROVIDER_GEMINI)).isEqualTo(1);
        assertThat(metrics.consecutiveFailures(AiProviderRouter.PROVIDER_CLAUDE)).isEqualTo(0);
    }

    @Test
    void routeJsonWithFailover_consentError_propagatesImmediatelyWithoutFailover() {
        UUID userId = UUID.randomUUID();
        doThrow(ApiException.forbidden("AI processing consent is required"))
                .when(consentService).validateAiConsent(userId);

        assertThatThrownBy(() -> router.routeJsonWithFailover("tailor-resume", "sys", "usr", userId))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("consent");

        verify(nvidia, never()).generateJsonWithUsage(anyString(), anyString(), any(), anyString());
        verify(gemini, never()).generateJsonWithUsage(anyString(), anyString(), any(), anyString());
        verify(claudeDirect, never()).generateJsonWithUsage(anyString(), anyString(), any(), anyString());
    }

    @Test
    void routeJsonWithFailover_allProvidersFail_throwsUserSafeAiExecutionException() {
        UUID userId = UUID.randomUUID();
        when(nvidia.generateJsonWithUsage("sys", "usr", userId, "tailor-resume"))
                .thenThrow(new AiExecutionException(ErrorKind.TIMEOUT, "timeout"));
        when(gemini.generateJsonWithUsage("sys", "usr", userId, "tailor-resume"))
                .thenThrow(new AiExecutionException(ErrorKind.TIMEOUT, "timeout"));
        when(claudeDirect.generateJsonWithUsage("sys", "usr", userId, "tailor-resume"))
                .thenThrow(new AiExecutionException(ErrorKind.TIMEOUT, "timeout"));

        assertThatThrownBy(() -> router.routeJsonWithFailover("tailor-resume", "sys", "usr", userId))
                .isInstanceOf(AiExecutionException.class)
                .satisfies(e -> assertThat(((AiExecutionException) e).getKind()).isEqualTo(ErrorKind.TIMEOUT));
    }
}
