package com.careerops.service;

import com.careerops.dto.CareerMemoryDtos.MemoryResponse;
import com.careerops.dto.LlmJsonResult;
import com.careerops.dto.LlmTokenUsage;
import com.careerops.exception.AiExecutionException;
import com.careerops.exception.AiExecutionException.ErrorKind;
import com.careerops.model.Job;
import com.careerops.model.PlanTier;
import com.careerops.model.UserProfile;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TailorResumeAiServiceTest {

    @Mock NvidiaService nvidia;
    @Mock AiProviderRouter router;
    @Mock CareerMemoryService careerMemoryService;
    @Mock TokenUsageService tokenUsage;
    @Mock UserPlanTierService planTierService;
    @Mock UserQuotaGrantService quotaGrantService;

    private final ObjectMapper mapper = new ObjectMapper();
    private SkillPromptLibrary promptLibrary;
    private TailorResumeAiService service;

    @BeforeEach
    void setUp() {
        promptLibrary = new SkillPromptLibrary(careerMemoryService);
        lenient().when(careerMemoryService.listEnabled(any())).thenReturn(List.<MemoryResponse>of());
        promptLibrary.init();

        service = new TailorResumeAiService(
                nvidia,
                router,
                new CvSkillExtractionService(),
                promptLibrary,
                mapper,
                tokenUsage,
                planTierService,
                quotaGrantService);

        lenient().when(planTierService.resolveForUser(any())).thenReturn(PlanTier.PRO);
        lenient().when(quotaGrantService.tokenBudget(any(), any())).thenReturn(500_000L);
        lenient().when(tokenUsage.hasExceededBudget(any(), any(Long.class))).thenReturn(false);
    }

    @Test
    void buildStrict_deduplicatesCvPayloadAndReconstructsOriginalServerSide() throws Exception {
        UUID userId = UUID.randomUUID();
        UserProfile profile = new UserProfile();
        profile.setTechStack(new String[]{"Java", "Spring Boot", "PostgreSQL"});
        profile.setTargetRoles(new String[]{"Senior Backend Engineer"});

        Job job = Job.builder()
                .title("Senior Backend Engineer")
                .company("Stripe")
                .description("Looking for Java, Spring Boot, PostgreSQL, distributed systems.")
                .build();

        String cvText = """
                Jane Doe
                jane@example.com

                ## Professional Summary
                Backend developer with 5 years of experience.

                ## Work Experience
                Backend Engineer Jan 2021 - Present
                Acme Corp | Dublin
                - Built REST APIs in Java and Spring Boot.

                ## Skills
                Java, Spring Boot, SQL
                """;
        List<CvMarkdownSections.Section> parsed = CvMarkdownSections.parse(cvText);

        ObjectNode aiResponse = mapper.readTree("""
                {
                  "tailoringPlan": "Highlight Java and Spring Boot.",
                  "summary": "Senior Backend Engineer with 5+ years delivering scalable platforms. Core strengths include Java, Spring Boot, and PostgreSQL. Ready to help Stripe scale payment APIs.",
                  "keywordsAdded": ["Java", "Spring Boot", "PostgreSQL"],
                  "sections": [
                    {
                      "name": "Professional Summary",
                      "rewritten": "Senior Backend Engineer with 5+ years delivering scalable platforms. Core strengths include Java, Spring Boot, and PostgreSQL. Ready to help Stripe scale payment APIs.",
                      "rationale": "Aligned summary to Stripe backend requirements."
                    },
                    {
                      "name": "Work Experience",
                      "rewritten": "Backend Engineer Jan 2021 - Present\\nAcme Corp | Dublin\\n- Architected Java and Spring Boot microservices with PostgreSQL, improving throughput by 40% and supporting reliable payment delivery.",
                      "rationale": "Rewritten using AI+V pattern."
                    },
                    {
                      "name": "Skills",
                      "rewritten": "Java, Spring Boot, PostgreSQL, Distributed Systems",
                      "rationale": "Prioritised JD skills."
                    }
                  ],
                  "warnings": []
                }
                """).deepCopy();

        when(router.routeJsonWithFailover(eq("tailor-resume"), any(), any(), eq(userId)))
                .thenReturn(new LlmJsonResult(
                        aiResponse,
                        new LlmTokenUsage("nvidia", "nemotron-49b", 900, 450, 1350, 0.00027)));

        TailorResumeAiService.TailorAiOutcome outcome =
                service.buildStrict(userId, profile, job, cvText, parsed);

        ArgumentCaptor<String> sysCaptor = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> userCaptor = ArgumentCaptor.forClass(String.class);
        verify(router).routeJsonWithFailover(eq("tailor-resume"), sysCaptor.capture(), userCaptor.capture(), eq(userId));

        assertThat(sysCaptor.getValue()).doesNotContain("Key Achievements:");
        assertThat(sysCaptor.getValue()).contains("Do NOT output `original`");
        assertThat(userCaptor.getValue()).doesNotContain("--- CURRENT CV (data/resume.md) ---");
        assertThat(userCaptor.getValue()).contains("do NOT echo original text");

        ObjectNode out = outcome.output();
        assertThat(out.path("tokensUsed").asInt()).isEqualTo(1350);
        assertThat(out.path("inputTokens").asInt()).isEqualTo(900);
        assertThat(out.path("outputTokens").asInt()).isEqualTo(450);
        assertThat(out.path("provider").asText()).isEqualTo("nvidia");
        assertThat(out.path("model").asText()).isEqualTo("nemotron-49b");

        // Server reconstructed original from parsedSections
        TailorResumeQuality.Diagnosis diag = TailorResumeQuality.diagnose(out);
        assertThat(diag.summaryChanged()).isTrue();
        assertThat(diag.experienceChanged()).isTrue();
        assertThat(diag.backfilledSectionCount()).isEqualTo(0);
        assertThat(out.path("sections").get(1).path("original").asText())
                .contains("Backend developer with 5 years");
    }

    @Test
    void buildStrict_unchangedOutput_throwsQualityRejected() throws Exception {
        UUID userId = UUID.randomUUID();
        UserProfile profile = new UserProfile();
        Job job = Job.builder().title("Backend Engineer").company("Acme").description("Java Spring Boot").build();

        String cvText = """
                ## Professional Summary
                Same summary text.

                ## Work Experience
                Engineer Jan 2021 - Present
                Acme | Dublin
                - Built APIs.
                """;
        List<CvMarkdownSections.Section> parsed = CvMarkdownSections.parse(cvText);

        ObjectNode unchanged = mapper.readTree("""
                {
                  "summary": "Same summary text.",
                  "sections": [
                    {"name": "Professional Summary", "rewritten": "Same summary text.", "rationale": "Same"},
                    {"name": "Work Experience", "rewritten": "Engineer Jan 2021 - Present\\nAcme | Dublin\\n- Built APIs.", "rationale": "Same"}
                  ]
                }
                """).deepCopy();

        when(router.routeJsonWithFailover(eq("tailor-resume"), any(), any(), eq(userId)))
                .thenReturn(new LlmJsonResult(unchanged, new LlmTokenUsage("nvidia", "m", 500, 200, 700, 0.0001)));

        assertThatThrownBy(() -> service.buildStrict(userId, profile, job, cvText, parsed))
                .isInstanceOf(AiExecutionException.class)
                .satisfies(e -> assertThat(((AiExecutionException) e).getKind())
                        .isEqualTo(ErrorKind.QUALITY_REJECTED));
    }
}
