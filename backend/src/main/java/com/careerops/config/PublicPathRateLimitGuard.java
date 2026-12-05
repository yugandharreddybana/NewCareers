package com.careerops.config;

import com.careerops.ratelimit.IpRateLimitFilter;
import com.careerops.security.PublicPathPolicy;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

import java.util.Set;

/**
 * Startup guard that verifies every public (unauthenticated) backend route exposed by
 * {@link PublicPathPolicy} is covered by IP-based rate limiting in
 * {@link IpRateLimitFilter}.
 *
 * <p>Without this guard, a developer could add a new public mutating endpoint to the
 * public-path policy and forget to add it to {@code IpRateLimitFilter}, leaving it with
 * zero rate limiting and exposed to brute-force / DoS abuse.
 *
 * <p>Known safe-method (GET/HEAD/OPTIONS) public endpoints are exempt from this check
 * since they do not accept mutating input.
 */
@Configuration
public class PublicPathRateLimitGuard implements ApplicationRunner {

    // Public paths that are safe (read-only) and do not require IP rate limiting.
    private static final Set<String> SAFE_PUBLIC_PATHS = Set.of(
        "/health",
        "/public/stats",
        "/.well-known/jwks.json",
        "/billing/plans",
        "/csrf",
        "/auth/captcha/challenge",
        "/referrals/validate",
        "/v3/api-docs",
        "/swagger-ui",
        "/swagger-ui.html"
    );

    private final PublicPathPolicy publicPathPolicy;
    private final IpRateLimitFilter ipRateLimitFilter;
    private final Environment environment;

    public PublicPathRateLimitGuard(PublicPathPolicy publicPathPolicy,
                                    IpRateLimitFilter ipRateLimitFilter,
                                    Environment environment) {
        this.publicPathPolicy = publicPathPolicy;
        this.ipRateLimitFilter = ipRateLimitFilter;
        this.environment = environment;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (environment.acceptsProfiles(Profiles.of("test"))) {
            return;
        }

        Set<String> limitedPaths = ipRateLimitFilter.getLimitedPaths();
        String[] publicPatterns = publicPathPolicy.securityPatterns();

        for (String pattern : publicPatterns) {
            // Strip trailing wildcard for comparison against exact paths.
            String base = pattern.endsWith("/**") ? pattern.substring(0, pattern.length() - 3) : pattern;

            if (SAFE_PUBLIC_PATHS.contains(base)) {
                continue; // read-only endpoint, no mutating input to protect
            }

            if (!limitedPaths.contains(base)) {
                System.err.println(
                    "WARNING: Public path '" + pattern + "' is not covered by IP rate limiting in " +
                    "IpRateLimitFilter. Add it to AUTH_LIMITED_PATHS or WEBHOOK_LIMITED_PATHS " +
                    "to prevent brute-force / DoS abuse."
                );
            }
        }
    }
}
