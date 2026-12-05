package com.careerops.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.security.SecureRandom;
import java.util.HexFormat;

/**
 * Double-submit CSRF cookie. Production and staging require {@code X-CSRF-Token}.
 * Local and test profiles reject only a mismatched header, matching the old BFF.
 */
@Component
public class CsrfCookieFilter extends OncePerRequestFilter {

    public static final String TOKEN_ATTRIBUTE = "csrfToken";

    private static final SecureRandom RANDOM = new SecureRandom();

    private final Environment environment;

    @Value("${app.csrf.strict:false}")
    private boolean strictProperty;

    public CsrfCookieFilter(Environment environment) {
        this.environment = environment;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {

        String existing = readCookie(req);
        String token = existing != null ? existing : newToken();
        req.setAttribute(TOKEN_ATTRIBUTE, token);
        res.addHeader(HttpHeaders.SET_COOKIE, csrfCookie(token).toString());

        if (isSafe(req.getMethod()) || isExempt(req)) {
            chain.doFilter(req, res);
            return;
        }

        String header = req.getHeader("X-CSRF-Token");
        if (strict()) {
            if (header == null || !header.equals(token)) {
                reject(res, header == null ? "CSRF validation failed: Token missing" : "CSRF validation failed: Token mismatch");
                return;
            }
        } else if (header == null) {
            reject(res, "CSRF validation failed: Token missing");
            return;
        } else if (!header.equals(token)) {
            reject(res, "CSRF validation failed: Token mismatch");
            return;
        }

        chain.doFilter(req, res);
    }

    private boolean strict() {
        return strictProperty || environment.acceptsProfiles(Profiles.of("prod", "staging"));
    }

    private ResponseCookie csrfCookie(String token) {
        boolean prod = environment.acceptsProfiles(Profiles.of("prod", "staging"));
        return ResponseCookie.from(AuthCookieNames.CSRF, token)
                .httpOnly(prod)
                .secure(prod)
                .path("/")
                .sameSite("Strict")
                .build();
    }

    private String readCookie(HttpServletRequest req) {
        if (req.getCookies() == null) {
            return null;
        }
        for (var cookie : req.getCookies()) {
            if (AuthCookieNames.CSRF.equals(cookie.getName())
                    && cookie.getValue() != null
                    && !cookie.getValue().isBlank()) {
                return cookie.getValue();
            }
        }
        return null;
    }

    private static boolean isSafe(String method) {
        return "GET".equalsIgnoreCase(method)
                || "HEAD".equalsIgnoreCase(method)
                || "OPTIONS".equalsIgnoreCase(method);
    }

    private static boolean isExempt(HttpServletRequest req) {
        String path = ServletPathNormalizer.normalize(req);
        return path.endsWith("/billing/webhook");
    }

    private static String newToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    private static void reject(HttpServletResponse res, String message) throws IOException {
        res.setStatus(HttpServletResponse.SC_FORBIDDEN);
        res.setContentType("application/json");
        res.getWriter().write("{\"error\":\"" + message + "\"}");
    }
}
