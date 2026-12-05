package com.careerops.controller;

import com.careerops.dto.AuthDtos.*;
import com.careerops.dto.AuthDtos.OnboardingCvParseResponse;
import com.careerops.security.AuthCookieNames;
import com.careerops.security.AuthCookies;
import com.careerops.security.JwtService;
import com.careerops.service.AuthService;
import com.careerops.service.OnboardingCvParseService;
import com.careerops.service.OnboardingEmailVerificationService;
import com.careerops.service.SignupIntentService;
import com.careerops.ratelimit.RateLimited;
import com.careerops.service.WordCaptchaService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import java.util.UUID;

/**
 * Task 118 - adds POST /auth/refresh and POST /auth/logout.
 *
 * CORS Policy:
 * - Allowed Origins: from ${cors.allowed.origins}
 * - Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS
 * - Headers: Content-Type, Authorization, X-Requested-With, X-CSRF-Token, X-Internal-Secret, X-Internal-User-Id
 * - Exposed: X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After
 */
@RestController
@RequestMapping({"/auth", "/v1/auth"})
@io.micrometer.core.annotation.Timed
public class AuthController {

    private final AuthService auth;
    private final SignupIntentService signupIntentService;
    private final OnboardingEmailVerificationService onboardingVerification;
    private final OnboardingCvParseService onboardingCvParse;
    private final WordCaptchaService wordCaptcha;
    private final Environment environment;
    private final AuthCookies cookies;
    private final JwtService jwtService;

    public AuthController(AuthService auth,
                          SignupIntentService signupIntentService,
                          OnboardingEmailVerificationService onboardingVerification,
                          OnboardingCvParseService onboardingCvParse,
                          WordCaptchaService wordCaptcha,
                          Environment environment,
                          AuthCookies cookies,
                          JwtService jwtService) {
        this.auth = auth;
        this.signupIntentService = signupIntentService;
        this.onboardingVerification = onboardingVerification;
        this.onboardingCvParse = onboardingCvParse;
        this.wordCaptcha = wordCaptcha;
        this.environment = environment;
        this.cookies = cookies;
        this.jwtService = jwtService;
    }

    @GetMapping("/captcha/challenge")
    public WordCaptchaChallengeResponse captchaChallenge() {
        return wordCaptcha.createChallenge();
    }

    @PostMapping("/signup-intent")
    public SignupIntentResponse signupIntent(@RequestBody @Valid SignupIntentRequest req) {
        return signupIntentService.create(req);
    }

    @PostMapping({"/register", "/signup"})
    public BrowserSessionResponse register(@RequestBody @Valid SignupRequest req,
                                           HttpServletRequest httpRequest,
                                           HttpServletResponse httpResponse) {
        return sessionOnly(httpRequest, httpResponse, auth.signup(req, httpRequest), null);
    }

    @PostMapping("/login")
    public Object login(@RequestBody @Valid LoginRequest req,
                        HttpServletRequest httpRequest,
                        HttpServletResponse httpResponse) {
        LoginFlowResponse flow = auth.login(req, httpRequest);
        if (Boolean.TRUE.equals(flow.requiresTwoFactor())) {
            cookies.rememberFlag(httpResponse, cookies.resolveRememberMe(httpRequest, req.rememberMe()));
            return new BrowserTwoFactorResponse(true, flow.challengeToken());
        }
        return sessionOnly(httpRequest, httpResponse, new AuthResponse(flow.token(), flow.refreshToken(), flow.user()), req.rememberMe());
    }

    @PostMapping("/two-factor/verify")
    public BrowserSessionResponse verifyTwoFactor(@RequestBody @Valid com.careerops.dto.SecurityDtos.TwoFactorVerifyRequest req,
                                                  HttpServletRequest httpRequest,
                                                  HttpServletResponse httpResponse) {
        return sessionOnly(httpRequest, httpResponse, auth.verifyTwoFactorLogin(req, httpRequest), null);
    }

    @PostMapping("/google")
    public BrowserSessionResponse google(@RequestBody @Valid GoogleAuthRequest req,
                                         HttpServletRequest httpRequest,
                                         HttpServletResponse httpResponse) {
        return sessionOnly(httpRequest, httpResponse, auth.authenticateWithGoogle(req, httpRequest), null);
    }

    @PostMapping("/google/link/confirm")
    public BrowserSessionResponse confirmGoogleLink(@RequestBody @Valid GoogleLinkConfirmRequest req,
                                                    HttpServletRequest httpRequest,
                                                    HttpServletResponse httpResponse) {
        return sessionOnly(httpRequest, httpResponse, auth.confirmGoogleLink(req, httpRequest), null);
    }

    @PostMapping("/forgot-password")
    @ResponseStatus(org.springframework.http.HttpStatus.ACCEPTED)
    public void forgot(@RequestBody @Valid ForgotRequest req) {
        auth.forgot(req);
    }

    @PostMapping("/reset-password")
    public void reset(@RequestBody @Valid VerifyOtpRequest req) {
        auth.verifyOtp(req);
    }

    @PostMapping("/onboarding/check-email")
    public OnboardingCheckEmailResponse checkOnboardingEmail(
            @RequestBody @Valid OnboardingCheckEmailRequest req) {
        onboardingVerification.checkEmailAvailable(req.email());
        return new OnboardingCheckEmailResponse(true);
    }

    @PostMapping("/onboarding/check-password")
    public OnboardingCheckPasswordResponse checkOnboardingPassword(
            @RequestBody @Valid OnboardingCheckPasswordRequest req) {
        signupIntentService.assertValidForPasswordCheck(req.signupIntentId(), req.email());
        auth.validateOnboardingPassword(req.password(), req.email());
        return new OnboardingCheckPasswordResponse(true);
    }

    @PostMapping("/onboarding/send-verification-otp")
    @ResponseStatus(org.springframework.http.HttpStatus.ACCEPTED)
    public OnboardingOtpSentResponse sendOnboardingVerificationOtp(
            @RequestBody @Valid OnboardingSendOtpRequest req) {
        return onboardingVerification.sendOtp(req.email(), req.firstName(), req.captchaToken());
    }

    @PostMapping("/onboarding/resend-verification-otp")
    @ResponseStatus(org.springframework.http.HttpStatus.ACCEPTED)
    public OnboardingOtpSentResponse resendOnboardingVerificationOtp(
            @RequestBody @Valid OnboardingResendOtpRequest req) {
        return onboardingVerification.resendOtp(req.email(), req.captchaToken());
    }

    @PostMapping("/onboarding/verify-email")
    public OnboardingVerificationResponse verifyOnboardingEmail(
            @RequestBody @Valid OnboardingVerifyEmailRequest req) {
        return onboardingVerification.verifyEmail(req.email(), req.otp(), req.captchaToken());
    }

    /**
     * POST /auth/onboarding/parse-cv - stateless CV parse for onboarding step 0.
     * Extracts work experience, education, projects, and a markdown preview.
     */
    @PostMapping(value = "/onboarding/parse-cv", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public OnboardingCvParseResponse parseOnboardingCv(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "signupIntentId", required = false) UUID signupIntentId,
            @RequestParam(value = "email", required = false) String email,
            @RequestParam(value = "captchaToken", required = false) String captchaToken)
            throws IOException {
        boolean requireSignupSession = environment.acceptsProfiles(Profiles.of("prod", "staging"));
        if (requireSignupSession) {
            if (signupIntentId == null) {
                throw new com.careerops.exception.ApiException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "Sign-up session required.");
            }
            if (email == null || email.isBlank()) {
                throw new com.careerops.exception.ApiException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "Email is required with sign-up session.");
            }
            auth.requireRecaptchaWhenConfigured(captchaToken);
        }
        boolean aiAllowed = false;
        if (signupIntentId != null) {
            if (email == null || email.isBlank()) {
                throw new com.careerops.exception.ApiException(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "Email is required with sign-up session.");
            }
            signupIntentService.assertEligibleForCvParse(signupIntentId, email);
            aiAllowed = true;
        }
        return onboardingCvParse.parse(file, aiAllowed
            ? OnboardingCvParseService.ParseOptions.withAi()
            : OnboardingCvParseService.ParseOptions.regexOnly());
    }

    /**
     * POST /auth/refresh
     * Accepts the raw refresh token, validates it, rotates it, and returns
     * a new access token + new refresh token.
     * Used by the frontend Axios interceptor (Task 120) to silently re-auth on 401.
     */
    @PostMapping("/refresh")
    public BrowserRefreshResponse refresh(@RequestBody(required = false) RefreshRequest req,
                                          HttpServletRequest httpRequest,
                                          HttpServletResponse httpResponse) {
        String refreshToken = req != null && req.refreshToken() != null && !req.refreshToken().isBlank()
                ? req.refreshToken()
                : cookies.read(httpRequest, AuthCookieNames.REFRESH);
        if (refreshToken == null || refreshToken.length() < 10) {
            throw com.careerops.exception.ApiException.unauthorized("Refresh token required");
        }
        AuthResponse issued = auth.refresh(refreshToken, httpRequest);
        cookies.issueSession(httpResponse, issued.token(), issued.refreshToken(), cookies.resolveRememberMe(httpRequest, null));
        return new BrowserRefreshResponse(issued.token(), issued.user());
    }

    /**
     * POST /auth/logout
     * Public so an expired access cookie can still clear the session.
     */
    @PostMapping("/logout")
    public Map<String, Boolean> logout(@RequestBody(required = false) LogoutRequest req,
                                       HttpServletRequest httpRequest,
                                       HttpServletResponse httpResponse) {
        String refreshToken = req != null && req.refreshToken() != null && !req.refreshToken().isBlank()
                ? req.refreshToken()
                : cookies.read(httpRequest, AuthCookieNames.REFRESH);
        String accessToken = resolveAccessToken(req, httpRequest);
        boolean logoutAll = req != null && Boolean.TRUE.equals(req.logoutAllDevices());
        UUID userId = userIdFromAccessToken(accessToken);
        boolean revoked = false;
        if (userId != null) {
            revoked = auth.logout(userId, refreshToken, accessToken, logoutAll, httpRequest);
        }
        cookies.clear(httpResponse);
        return Map.of("ok", true, "revoked", revoked);
    }

    private BrowserSessionResponse sessionOnly(HttpServletRequest request,
                                               HttpServletResponse response,
                                               AuthResponse issued,
                                               Boolean explicitRemember) {
        cookies.issueSession(response, issued.token(), issued.refreshToken(),
                cookies.resolveRememberMe(request, explicitRemember));
        return new BrowserSessionResponse(issued.user());
    }

    private UUID userIdFromAccessToken(String accessToken) {
        if (accessToken == null || accessToken.isBlank()) {
            return null;
        }
        try {
            return UUID.fromString(jwtService.parseUserId(accessToken));
        } catch (Exception ignored) {
            return null;
        }
    }

    private String resolveAccessToken(LogoutRequest req, HttpServletRequest httpRequest) {
        if (req != null && req.accessToken() != null && !req.accessToken().isBlank()) {
            return req.accessToken();
        }
        String header = httpRequest.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String bearer = header.substring(7).trim();
            if (!bearer.isEmpty()) {
                return bearer;
            }
        }
        return cookies.read(httpRequest, AuthCookieNames.SESSION);
    }

    /**
     * GET /auth/me - returns the currently authenticated user.
     *
     * Pass 6 #6.045 - frontend AuthContext calls this on mount to verify the
     * session and pick up role/onboarded changes. Auth happens via the standard
     * trust filter, so userId is read from {@link com.careerops.util.AuthUtil}.
     */
    @GetMapping("/me")
    @RateLimited(capacity = 300, requestsPerMinute = 300)
    public UserDto me() {
        return auth.me(com.careerops.util.AuthUtil.currentUserId());
    }

    /**
     * POST /auth/reauth - step-up re-authentication. Verifies the user's
     * current password without issuing a new session. Used by the frontend
     * before sensitive actions (account deletion, 2FA disable) to confirm
     * the user is still present. Returns a 5-minute step-up validity window.
     */
    @PostMapping("/reauth")
    @RateLimited(capacity = 10, requestsPerMinute = 10)
    public com.careerops.dto.AuthDtos.ReauthResponse reauth(
            @RequestBody @Valid com.careerops.dto.AuthDtos.ReauthRequest req) {
        return auth.reauth(req.email(), req.currentPassword());
    }
}
