package com.careerops.ratelimit;

import com.careerops.exception.ErrorResponse;
import com.careerops.security.ServletPathNormalizer;
import com.careerops.security.TrustedProxyIpResolver;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.Set;

/**
 * Per-IP rate limiter for auth brute-force endpoints and Stripe webhooks.
 * Login and 2FA: 5 requests per 15 minutes per IP (Express production login limiter).
 * Other auth routes: 20 requests per 15 minutes per IP.
 * Webhook: 100 requests per minute per IP (Stripe retry bursts).
 */
@Component
public class IpRateLimitFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(IpRateLimitFilter.class);
    private static final long AUTH_RETRY_AFTER_SECONDS = 900;
    private static final long WEBHOOK_RETRY_AFTER_SECONDS = 60;
    private static final int LOGIN_REQUESTS_PER_15_MIN = 5;
    private static final int AUTH_REQUESTS_PER_15_MIN = 20;
    private static final int WEBHOOK_REQUESTS_PER_MINUTE = 100;

    private static final Set<String> LOGIN_LIMITED_PATHS = Set.of(
            "/auth/login",
            "/auth/two-factor/verify"
    );

    private static final Set<String> AUTH_LIMITED_PATHS = Set.of(
            "/auth/register",
            "/auth/signup",
            "/auth/signup-intent",
            "/auth/login",
            "/auth/logout",
            "/auth/google",
            "/auth/two-factor/verify",
            "/auth/google/link/confirm",
            "/auth/refresh",
            "/auth/forgot-password",
            "/auth/reset-password",
            "/auth/captcha/challenge",
            "/auth/onboarding/check-email",
            "/auth/onboarding/check-password",
            "/auth/onboarding/send-verification-otp",
            "/auth/onboarding/resend-verification-otp",
            "/auth/onboarding/verify-email",
            "/auth/onboarding/parse-cv"
    );

    private static final Set<String> WEBHOOK_LIMITED_PATHS = Set.of(
            "/billing/webhook",
            "/v1/billing/webhook"
    );

    private final com.github.benmanes.caffeine.cache.Cache<String, Bucket> buckets =
            com.github.benmanes.caffeine.cache.Caffeine.newBuilder()
                    .maximumSize(100_000)
                    .expireAfterAccess(Duration.ofHours(1))
                    .build();

    private final Bandwidth loginBandwidth = Bandwidth.builder()
            .capacity(LOGIN_REQUESTS_PER_15_MIN)
            .refillGreedy(LOGIN_REQUESTS_PER_15_MIN, Duration.ofMinutes(15))
            .initialTokens(LOGIN_REQUESTS_PER_15_MIN)
            .build();

    private final Bandwidth authBandwidth = Bandwidth.builder()
            .capacity(AUTH_REQUESTS_PER_15_MIN)
            .refillGreedy(AUTH_REQUESTS_PER_15_MIN, Duration.ofMinutes(15))
            .initialTokens(AUTH_REQUESTS_PER_15_MIN)
            .build();

    private final Bandwidth webhookBandwidth = Bandwidth.builder()
            .capacity(WEBHOOK_REQUESTS_PER_MINUTE)
            .refillGreedy(WEBHOOK_REQUESTS_PER_MINUTE, Duration.ofMinutes(1))
            .initialTokens(WEBHOOK_REQUESTS_PER_MINUTE)
            .build();

    private final ObjectMapper mapper;
    private final Environment environment;

    public IpRateLimitFilter(ObjectMapper mapper, Environment environment) {
        this.mapper = mapper;
        this.environment = environment;
    }

    /**
     * Returns all servlet paths that this filter applies IP-based rate limiting to.
     * Used by startup validation to ensure no public mutating endpoint is left unprotected.
     */
    public Set<String> getLimitedPaths() {
        Set<String> all = new java.util.LinkedHashSet<>(AUTH_LIMITED_PATHS);
        all.addAll(WEBHOOK_LIMITED_PATHS);
        return all;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req,
                                    HttpServletResponse res,
                                    FilterChain chain)
            throws ServletException, IOException {

        // ponytail: test loops hit login hard; keep limits in all other profiles
        if (environment.acceptsProfiles(Profiles.of("test"))) {
            chain.doFilter(req, res);
            return;
        }

        String path = ServletPathNormalizer.normalize(req);
        Bandwidth bandwidth = null;
        String limitKind = null;

        if (LOGIN_LIMITED_PATHS.contains(path)) {
            bandwidth = loginBandwidth;
            limitKind = "login";
        } else if (AUTH_LIMITED_PATHS.contains(path)) {
            bandwidth = authBandwidth;
            limitKind = "auth";
        } else if (WEBHOOK_LIMITED_PATHS.contains(path)) {
            bandwidth = webhookBandwidth;
            limitKind = "webhook";
        }

        if (bandwidth == null) {
            chain.doFilter(req, res);
            return;
        }

        String clientIp = TrustedProxyIpResolver.resolveClientIp(req);
        String bucketKey = limitKind + ":" + path + ":" + clientIp;
        final Bandwidth selectedBandwidth = bandwidth;
        Bucket bucket = buckets.get(bucketKey, key ->
                Bucket.builder().addLimit(selectedBandwidth).build());

        if (!bucket.tryConsume(1)) {
            sendTooManyRequests(res, clientIp, path, limitKind);
            return;
        }

        chain.doFilter(req, res);
    }

    private void sendTooManyRequests(HttpServletResponse res, String clientIp, String path, String limitKind) {
        log.warn("{} IP rate limit breached for ip={} on path={}", limitKind, clientIp, path);
        try {
            res.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            res.setContentType(MediaType.APPLICATION_JSON_VALUE);
            long retryAfter = "webhook".equals(limitKind) ? WEBHOOK_RETRY_AFTER_SECONDS : AUTH_RETRY_AFTER_SECONDS;
            res.setHeader("Retry-After", String.valueOf(retryAfter));
            mapper.writeValue(res.getWriter(), ErrorResponse.of(
                    "Too many requests. Please wait " + retryAfter + " second(s) before retrying.",
                    HttpStatus.TOO_MANY_REQUESTS.value()));
        } catch (Exception e) {
            log.warn("failed to write 429 body for path={}", path, e);
        }
    }
}
