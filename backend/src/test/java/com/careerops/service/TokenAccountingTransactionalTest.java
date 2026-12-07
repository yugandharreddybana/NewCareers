package com.careerops.service;

import com.careerops.dto.LlmJsonResult;
import com.careerops.dto.LlmTokenUsage;
import com.careerops.exception.AiExecutionException;
import com.careerops.exception.AiExecutionException.ErrorKind;
import com.careerops.model.Job;
import com.careerops.model.SkillRun;
import com.careerops.model.Subscription;
import com.careerops.model.SubscriptionPlan;
import com.careerops.model.User;
import com.careerops.model.UserConsent;
import com.careerops.model.UserCv;
import com.careerops.model.UserJob;
import com.careerops.model.UserProfile;
import com.careerops.ratelimit.RateLimitFilter;
import com.careerops.repository.AiTokenUsageRepository;
import com.careerops.repository.JobRepository;
import com.careerops.repository.SkillRunRepository;
import com.careerops.repository.SubscriptionRepository;
import com.careerops.repository.UserConsentRepository;
import com.careerops.repository.UserCvRepository;
import com.careerops.repository.UserJobRepository;
import com.careerops.repository.UserProfileRepository;
import com.careerops.repository.UserRepository;
import com.careerops.security.JwtService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(
        classes = com.careerops.CareerOpsApplication.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TokenAccountingTransactionalTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper mapper;
    @Autowired JwtService jwt;
    @Autowired RateLimitFilter rateLimitFilter;
    @Autowired UserRepository users;
    @Autowired UserProfileRepository profiles;
    @Autowired UserCvRepository cvs;
    @Autowired JobRepository jobs;
    @Autowired UserJobRepository userJobs;
    @Autowired UserConsentRepository consents;
    @Autowired OrgProvisioningService orgProvisioning;
    @Autowired SubscriptionRepository subscriptions;
    @Autowired SkillRunRepository skillRuns;
    @Autowired AiTokenUsageRepository tokenUsageRepo;

    @MockBean NvidiaService nvidiaService;
    @MockBean GeminiService geminiService;
    @MockBean ClaudeDirectService claudeDirectService;

    private UUID userId;
    private UUID userJobId;
    private String token;

    @BeforeEach
    void setUp() {
        Object cache = ReflectionTestUtils.getField(rateLimitFilter, "buckets");
        if (cache instanceof com.github.benmanes.caffeine.cache.Cache<?, ?> c) {
            c.invalidateAll();
        }

        lenient().when(nvidiaService.isConfigured()).thenReturn(true);
        lenient().when(geminiService.isConfigured()).thenReturn(false);
        lenient().when(claudeDirectService.isConfigured()).thenReturn(false);

        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String email = "tokens-" + suffix + "@example.com";
        User u = users.save(User.builder()
                .name("Alice Tester")
                .username("tokens-" + suffix)
                .email(email)
                .passwordHash("hash")
                .role(User.Role.USER)
                .locale("en")
                .aiProcessingConsent(true)
                .build());
        userId = u.getId();

        var provisioned = orgProvisioning.provisionForNewUser(u);
        Subscription sub = subscriptions.findByOrganizationId(provisioned.orgId()).orElseThrow();
        sub.setPlan(SubscriptionPlan.PRO);
        subscriptions.save(sub);

        consents.save(UserConsent.builder()
                .userId(userId).consentType(UserConsent.ConsentType.ESSENTIAL).version("v1.0").accepted(true)
                .acceptedAt(Instant.now()).build());
        consents.save(UserConsent.builder()
                .userId(userId).consentType(UserConsent.ConsentType.AI_PROCESSING).version("v1.0").accepted(true)
                .acceptedAt(Instant.now()).build());

        UserProfile profile = new UserProfile();
        profile.setUserId(userId);
        profile.setTargetRoles(new String[]{"Senior Backend Engineer"});
        profile.setTechStack(new String[]{"Java", "Spring Boot", "PostgreSQL"});
        profile.setLocation("Dublin, Ireland");
        profiles.save(profile);

        String cvMarkdown = """
                Alice Tester
                alice@example.com | Dublin, Ireland

                ## Professional Summary
                Backend software engineer with 5 years of experience.

                ## Work Experience
                Backend Engineer Jan 2021 - Present
                Acme Ltd | Dublin
                - Built Java REST services and PostgreSQL queries.

                ## Skills
                Java, Spring Boot, PostgreSQL
                """;
        cvs.save(UserCv.builder()
                .userId(userId)
                .fileName("alice-cv.pdf")
                .storagePath("local/alice-cv.pdf")
                .fileType("application/pdf")
                .parsedText(cvMarkdown)
                .cvMarkdown(cvMarkdown)
                .isActive(true)
                .build());

        Job job = jobs.save(Job.builder()
                .title("Senior Backend Engineer")
                .company("FinTech Ireland")
                .location("Dublin, Ireland")
                .description("Seeking Senior Backend Engineer with Java, Spring Boot, PostgreSQL, microservices.")
                .sourceName("test")
                .build());

        UserJob uj = userJobs.save(UserJob.builder()
                .userId(userId)
                .jobId(job.getId())
                .matchPercent(85)
                .build());
        userJobId = uj.getId();
        token = jwt.issue(userId.toString(), email);
    }

    @Test
    void tailorResumeAndCoverLetter_success_recordsExactTokensAndDecrementsLimits() throws Exception {
        JsonNode limitsBefore = readLimits();
        long aiRemainingBefore = limitsBefore.path("aiTokens").path("remaining").asLong();
        long skillsRemainingBefore = limitsBefore.path("skillRuns").path("remaining").asLong();

        var tailorJson = mapper.readTree("""
                {
                  "tailoringPlan": "Align summary and experience with Java and Spring Boot.",
                  "summary": "Senior Backend Engineer with 5+ years building distributed services. Core strengths include Java, Spring Boot, and PostgreSQL. Positioned to help FinTech Ireland scale reliable backend APIs.",
                  "keywordsAdded": ["Java", "Spring Boot", "PostgreSQL", "microservices"],
                  "sections": [
                    {
                      "name": "Professional Summary",
                      "rewritten": "Senior Backend Engineer with 5+ years building distributed services. Core strengths include Java, Spring Boot, and PostgreSQL. Positioned to help FinTech Ireland scale reliable backend APIs.",
                      "rationale": "Matched JD summary contract."
                    },
                    {
                      "name": "Work Experience",
                      "rewritten": "Backend Engineer Jan 2021 - Present\\nAcme Ltd | Dublin\\n- Architected Java and Spring Boot microservices with PostgreSQL, cutting latency by 35% and supporting high-volume payments.",
                      "rationale": "Rewritten using AI+V bullets."
                    },
                    {
                      "name": "Skills",
                      "rewritten": "Java, Spring Boot, PostgreSQL, Microservices",
                      "rationale": "Prioritised JD skills."
                    }
                  ],
                  "warnings": []
                }
                """);
        when(nvidiaService.generateJsonWithUsage(anyString(), anyString(), eq(userId), eq("tailor-resume")))
                .thenReturn(new LlmJsonResult(
                        tailorJson, new LlmTokenUsage("nvidia", "nemotron-49b", 1200, 600, 1800, 0.00036)));

        mockMvc.perform(post("/skills/start")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"userJobId":"%s","skillName":"tailor-resume"}
                                """.formatted(userJobId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("RESULT"))
                .andExpect(jsonPath("$.tokensUsed").value(1800))
                .andExpect(jsonPath("$.data.tokensUsed").value(1800))
                .andExpect(jsonPath("$.data.inputTokens").value(1200))
                .andExpect(jsonPath("$.data.outputTokens").value(600));

        String longLetter = "Dear Hiring Manager,\n\n"
                + "I am excited to apply for the Senior Backend Engineer role at FinTech Ireland. "
                + "With five years of production Java and Spring Boot experience in Dublin, I have built "
                + "high-throughput microservices backed by PostgreSQL that cut API latency by 35%.\n\n"
                + "At Acme Ltd, I designed resilient payment workflows, automated deployment pipelines, "
                + "and mentored junior engineers on distributed systems reliability.\n\n"
                + "Yours sincerely,\n\nAlice Tester";
        var coverJson = mapper.createObjectNode()
                .put("letter", longLetter)
                .put("toneIndicator", "Professional & Direct")
                .put("wordCount", 70);
        coverJson.putArray("personalisationHighlights").add("Java & Spring Boot alignment");

        when(nvidiaService.generateJsonWithUsage(anyString(), anyString(), eq(userId), eq("cover-letter")))
                .thenReturn(new LlmJsonResult(
                        coverJson, new LlmTokenUsage("nvidia", "nemotron-49b", 700, 350, 1050, 0.00021)));

        mockMvc.perform(post("/skills/start")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"userJobId":"%s","skillName":"cover-letter"}
                                """.formatted(userJobId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("RESULT"))
                .andExpect(jsonPath("$.tokensUsed").value(1050))
                .andExpect(jsonPath("$.data.tokensUsed").value(1050))
                .andExpect(jsonPath("$.data.inputTokens").value(700))
                .andExpect(jsonPath("$.data.outputTokens").value(350));

        // Verify persisted SkillRun.totalTokens and AiTokenUsage rows
        SkillRun tailorRun = skillRuns.findFirstByUserIdAndUserJobIdAndSkillOrderByCreatedAtDesc(
                userId, userJobId, "tailor-resume").orElseThrow();
        assertThat(tailorRun.getTotalTokens()).isEqualTo(1800);

        SkillRun coverRun = skillRuns.findFirstByUserIdAndUserJobIdAndSkillOrderByCreatedAtDesc(
                userId, userJobId, "cover-letter").orElseThrow();
        assertThat(coverRun.getTotalTokens()).isEqualTo(1050);

        assertThat(tokenUsageRepo.findByUserIdOrderByCreatedAtDesc(userId)).hasSize(2);
        assertThat(tokenUsageRepo.sumTokensByUser(userId)).isEqualTo(2850L);

        JsonNode limitsAfter = readLimits();
        assertThat(limitsAfter.path("aiTokens").path("remaining").asLong())
                .isEqualTo(aiRemainingBefore - 2850L);
        assertThat(limitsAfter.path("skillRuns").path("remaining").asLong())
                .isEqualTo(skillsRemainingBefore - 2L);
    }

    @Test
    void tailorResumeAndCoverLetter_failuresAndQualityRejection_deductZeroTokensAndZeroRuns() throws Exception {
        JsonNode limitsBefore = readLimits();
        long aiRemainingBefore = limitsBefore.path("aiTokens").path("remaining").asLong();
        long skillsRemainingBefore = limitsBefore.path("skillRuns").path("remaining").asLong();

        // 1. Timeout on tailor-resume
        when(nvidiaService.generateJsonWithUsage(anyString(), anyString(), eq(userId), eq("tailor-resume")))
                .thenThrow(new AiExecutionException(ErrorKind.TIMEOUT, "The AI service timed out. Please try again."));

        mockMvc.perform(post("/skills/start")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"userJobId":"%s","skillName":"tailor-resume"}
                                """.formatted(userJobId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("ERROR"))
                .andExpect(jsonPath("$.tokensUsed").value(0));

        // 2. Quality gate rejection on tailor-resume (echoed CV unchanged)
        var unchangedJson = mapper.readTree("""
                {
                  "summary": "Backend software engineer with 5 years of experience.",
                  "sections": [
                    {"name": "Professional Summary", "rewritten": "Backend software engineer with 5 years of experience.", "rationale": "Same"},
                    {"name": "Work Experience", "rewritten": "Backend Engineer Jan 2021 - Present\\nAcme Ltd | Dublin\\n- Built Java REST services and PostgreSQL queries.", "rationale": "Same"}
                  ]
                }
                """);
        when(nvidiaService.generateJsonWithUsage(anyString(), anyString(), eq(userId), eq("tailor-resume")))
                .thenReturn(new LlmJsonResult(
                        unchangedJson, new LlmTokenUsage("nvidia", "nemotron-49b", 900, 400, 1300, 0.00026)));

        mockMvc.perform(post("/skills/start")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"userJobId":"%s","skillName":"tailor-resume"}
                                """.formatted(userJobId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("ERROR"))
                .andExpect(jsonPath("$.tokensUsed").value(0));

        // 3. Incomplete cover-letter (< 50 words)
        var shortCover = mapper.createObjectNode()
                .put("letter", "Dear Hiring Manager, short incomplete letter.")
                .put("wordCount", 6);
        when(nvidiaService.generateJsonWithUsage(anyString(), anyString(), eq(userId), eq("cover-letter")))
                .thenReturn(new LlmJsonResult(
                        shortCover, new LlmTokenUsage("nvidia", "nemotron-49b", 400, 50, 450, 0.00009)));

        mockMvc.perform(post("/skills/start")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"userJobId":"%s","skillName":"cover-letter"}
                                """.formatted(userJobId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("ERROR"))
                .andExpect(jsonPath("$.tokensUsed").value(0));

        assertThat(tokenUsageRepo.findByUserIdOrderByCreatedAtDesc(userId)).isEmpty();
        assertThat(skillRuns.findAllByUserIdOrderByCreatedAtDesc(userId)).isEmpty();

        JsonNode limitsAfter = readLimits();
        assertThat(limitsAfter.path("aiTokens").path("remaining").asLong()).isEqualTo(aiRemainingBefore);
        assertThat(limitsAfter.path("skillRuns").path("remaining").asLong()).isEqualTo(skillsRemainingBefore);
    }

    private JsonNode readLimits() throws Exception {
        MvcResult res = mockMvc.perform(get("/usage/limits")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return mapper.readTree(res.getResponse().getContentAsString());
    }
}
