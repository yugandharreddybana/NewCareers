package com.careerops.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.junit.jupiter.api.MethodOrderer.OrderAnnotation;
import org.junit.jupiter.api.Order;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.careerops.security.CsrfCookieFilter;
import com.careerops.support.OnboardingVerificationTestSupport;
import org.springframework.test.util.ReflectionTestUtils;

import jakarta.servlet.http.Cookie;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Task 143 — AuthController integration test
 * Flow: register → login → access token → protected route → refresh → protected route.
 */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestMethodOrder(OrderAnnotation.class)
class AuthControllerIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired CsrfCookieFilter csrfCookieFilter;
    @Autowired ObjectMapper objectMapper;

    private static Cookie sessionCookie;
    private static Cookie refreshCookie;
    private static String userId;

    private static final String EMAIL    = "inttest_" + System.currentTimeMillis() + "@careerops.test";
    private static final String PASSWORD = "N0tPwned!" + System.currentTimeMillis();
    private static final String NAME     = "Integration Tester";
    private static final String USERNAME = "inttest" + System.currentTimeMillis();
    @Test @Order(0)
    @DisplayName("0 — check-email available without authentication")
    void checkEmailAvailableWithoutAuth() throws Exception {
        String freshEmail = "checkavail_" + System.currentTimeMillis() + "@careerops.test";
        mockMvc.perform(
            post("/auth/onboarding/check-email")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", freshEmail)))
        )
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.available").value(true));
    }

    @Test @Order(0)
    @DisplayName("0c — parse-cv accepts multipart upload without authentication")
    void parseOnboardingCvMultipartWithoutAuth() throws Exception {
        byte[] pdfMagic = new byte[] { 0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34, 0x0A };
        MockMultipartFile file = new MockMultipartFile(
            "file", "cv.pdf", "application/pdf", pdfMagic
        );

        mockMvc.perform(multipart("/auth/onboarding/parse-cv").file(file))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.error").exists());
    }

    @Test @Order(0)
    @DisplayName("0b — check-password requires signup intent")
    void checkPasswordSecureForSignupIntent() throws Exception {
        String e2eEmail = "pwcheck_" + System.currentTimeMillis() + "@careerops.test";
        Map<String, Object> intentBody = new HashMap<>();
        intentBody.put("email", e2eEmail);
        intentBody.put("password", "Test@1234");
        intentBody.put("consents", OnboardingVerificationTestSupport.defaultSignupConsents());

        MvcResult intentResult = mockMvc.perform(
            post("/auth/signup-intent")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(intentBody))
        )
        .andExpect(status().isOk())
        .andReturn();

        String signupIntentId = objectMapper.readTree(intentResult.getResponse().getContentAsString())
                .get("signupIntentId").asText();

        Map<String, String> body = Map.of(
                "signupIntentId", signupIntentId,
                "email", e2eEmail,
                "password", "Test@1234");
        mockMvc.perform(
            post("/auth/onboarding/check-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body))
        )
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.secure").value(true));
    }

    @Test @Order(0)
    @DisplayName("0c — check-password via /v1/auth servlet path (direct Java /api/v1/* access)")
    void checkPasswordViaV1ServletPath() throws Exception {
        String e2eEmail = "pwcheck_v1_" + System.currentTimeMillis() + "@careerops.test";
        Map<String, Object> intentBody = new HashMap<>();
        intentBody.put("email", e2eEmail);
        intentBody.put("password", "Test@1234");
        intentBody.put("consents", OnboardingVerificationTestSupport.defaultSignupConsents());

        MvcResult intentResult = mockMvc.perform(
            post("/v1/auth/signup-intent")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(intentBody))
        )
        .andExpect(status().isOk())
        .andReturn();

        String signupIntentId = objectMapper.readTree(intentResult.getResponse().getContentAsString())
                .get("signupIntentId").asText();

        Map<String, String> body = Map.of(
                "signupIntentId", signupIntentId,
                "email", e2eEmail,
                "password", "Test@1234");
        mockMvc.perform(
            post("/v1/auth/onboarding/check-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body))
        )
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.secure").value(true));
    }

    @Test @Order(1)
    @DisplayName("1 — register new user")
    void registerNewUser() throws Exception {
        UUID verificationId = OnboardingVerificationTestSupport.verifyEmailForTest(
                mockMvc, objectMapper, EMAIL);
        Map<String, Object> body = new HashMap<>();
        body.put("name", NAME);
        body.put("username", USERNAME);
        body.put("email", EMAIL);
        body.put("password", PASSWORD);
        body.put("emailVerificationId", verificationId.toString());
        body.put("consents", OnboardingVerificationTestSupport.defaultSignupConsents());

        MvcResult result = mockMvc.perform(
            post("/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body))
        )
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.token").doesNotExist())
        .andExpect(jsonPath("$.refreshToken").doesNotExist())
        .andExpect(jsonPath("$.user.id").exists())
        .andReturn();

        assertThat(cookie(result, "co_session")).isNotNull();
        assertThat(cookie(result, "co_refresh")).isNotNull();
    }

    @Test @Order(2)
    @DisplayName("2 — login returns access + refresh tokens")
    void loginReturnsTokens() throws Exception {
        MvcResult captchaResult = mockMvc.perform(get("/auth/captcha/challenge"))
                .andExpect(status().isOk())
                .andReturn();
        Map<?, ?> captchaBody = objectMapper.readValue(
                captchaResult.getResponse().getContentAsString(), Map.class);
        String challengeId = (String) captchaBody.get("challengeId");
        String imageSvg = (String) captchaBody.get("imageSvg");
        String answer = java.util.regex.Pattern.compile("<text[^>]*>([^<])</text>")
                .matcher(imageSvg)
                .results()
                .map(match -> match.group(1))
                .reduce("", String::concat);
        String captchaToken = challengeId + ":" + answer;

        MvcResult result = mockMvc.perform(
            post("/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                    "email", EMAIL, "password", PASSWORD, "captchaToken", captchaToken
                )))
        )
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.token").doesNotExist())
        .andExpect(jsonPath("$.refreshToken").doesNotExist())
        .andExpect(jsonPath("$.user.id").exists())
        .andReturn();

        sessionCookie = cookie(result, "co_session");
        refreshCookie = cookie(result, "co_refresh");
        Map<?, ?> body = objectMapper.readValue(result.getResponse().getContentAsString(), Map.class);
        userId = (String) ((Map<?, ?>) body.get("user")).get("id");
        assertThat(sessionCookie).isNotNull();
        assertThat(refreshCookie).isNotNull();
        assertThat(userId).isNotBlank();
    }

    @Test @Order(3)
    @DisplayName("3 — access protected route with session cookie only")
    void accessProtectedRouteWithCookie() throws Exception {
        mockMvc.perform(get("/profile").cookie(sessionCookie))
        .andExpect(status().isOk());
    }

    @Test @Order(4)
    @DisplayName("4 — refresh cookie returns a new access token and no refresh token")
    void refreshTokenReturnsNewAccessToken() throws Exception {
        MvcResult result = mockMvc.perform(
            post("/auth/refresh")
                .cookie(refreshCookie)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}")
        )
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.token").exists())
        .andExpect(jsonPath("$.refreshToken").doesNotExist())
        .andReturn();

        sessionCookie = cookie(result, "co_session");
        refreshCookie = cookie(result, "co_refresh");
        assertThat(sessionCookie).isNotNull();
        assertThat(refreshCookie).isNotNull();
    }

    @Test @Order(5)
    @DisplayName("5 — access protected route with refreshed cookie")
    void accessProtectedRouteWithRefreshedToken() throws Exception {
        mockMvc.perform(get("/profile").cookie(sessionCookie))
        .andExpect(status().isOk());
    }

    @Test @Order(6)
    @DisplayName("6 — bad session cookie is 401")
    void badCookieIsUnauthorized() throws Exception {
        mockMvc.perform(get("/profile").cookie(new Cookie("co_session", "not-a-jwt")))
        .andExpect(status().isUnauthorized());
    }

    @Test @Order(7)
    @DisplayName("7 — mutating call without X-CSRF-Token is rejected")
    void mutatingCallWithoutCsrfIsRejected() throws Exception {
        ReflectionTestUtils.setField(csrfCookieFilter, "strictProperty", true);
        try {
            mockMvc.perform(post("/auth/logout").cookie(sessionCookie))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.containsString("Token missing")));
        } finally {
            ReflectionTestUtils.setField(csrfCookieFilter, "strictProperty", false);
        }
    }

    private static Cookie cookie(MvcResult result, String name) {
        for (String header : result.getResponse().getHeaders("Set-Cookie")) {
            String prefix = name + "=";
            if (!header.startsWith(prefix)) {
                continue;
            }
            String value = header.substring(prefix.length());
            int semi = value.indexOf(';');
            if (semi >= 0) {
                value = value.substring(0, semi);
            }
            return new Cookie(name, value);
        }
        return null;
    }
}
