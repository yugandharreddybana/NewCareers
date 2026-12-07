package com.careerops.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Defense-in-depth security headers filter.
 * Adds headers not covered by Spring Security's HttpHeaders config:
 *   - Cache-Control: no-store on sensitive/auth endpoints
 *   - X-Content-Type-Options: nosniff
 *   - X-Frame-Options: DENY
 *   - X-XSS-Protection: 1; mode=block (legacy IE support)
 *   - Cross-Origin-Resource-Policy: same-origin
 *   - Clear-Site-Data on logout
 */
@Component
public class SecureHeadersFilter extends OncePerRequestFilter {

    private static final String CACHE_CONTROL = "Cache-Control";
    private static final String NO_STORE = "no-store, no-cache, must-revalidate, private, max-age=0";
    private static final String X_CONTENT_TYPE_OPTIONS = "X-Content-Type-Options";
    private static final String X_FRAME_OPTIONS = "X-Frame-Options";
    private static final String X_XSS_PROTECTION = "X-XSS-Protection";
    private static final String CROSS_ORIGIN_RESOURCE_POLICY = "Cross-Origin-Resource-Policy";
    private static final String CLEAR_SITE_DATA = "Clear-Site-Data";

    // Paths that should never be cached (contain PII, auth data, financial data)
    private static final String[] NO_CACHE_PATHS = {
        "/auth/", "/account/", "/profile/", "/cv/", "/billing/",
        "/jobs/", "/kanban/", "/outreach/", "/networking/", "/admin/",
        "/user/", "/workspace/", "/watchlist/", "/referral/",
    };

    private final boolean production;

    public SecureHeadersFilter(Environment environment) {
        this.production = environment.acceptsProfiles(Profiles.of("prod", "staging"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        String path = request.getRequestURI();

        // Cache-Control: no-store for all auth and user-data paths
        if (shouldNoCache(path)) {
            response.setHeader(CACHE_CONTROL, NO_STORE);
        }

        // Content type sniffing protection
        response.setHeader(X_CONTENT_TYPE_OPTIONS, "nosniff");

        // Clickjacking protection
        response.setHeader(X_FRAME_OPTIONS, "DENY");

        // Legacy XSS protection (IE, old browsers)
        response.setHeader(X_XSS_PROTECTION, "1; mode=block");

        // Prevent resource from being loaded cross-origin
        response.setHeader(CROSS_ORIGIN_RESOURCE_POLICY, "same-origin");

        // Clear site data on logout (production only, requires HTTPS)
        if (production && path.contains("/auth/logout")) {
            response.setHeader(CLEAR_SITE_DATA, "\"cache\", \"cookies\", \"storage\", \"*\"");
        }

        filterChain.doFilter(request, response);
    }

    private boolean shouldNoCache(String path) {
        for (String prefix : NO_CACHE_PATHS) {
            if (path.startsWith(prefix)) {
                return true;
            }
        }
        return false;
    }
}
