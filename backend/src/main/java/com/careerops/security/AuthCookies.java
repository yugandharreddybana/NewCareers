package com.careerops.security;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * HttpOnly session cookies. The refresh token is never written into JSON.
 */
@Component
public class AuthCookies {

    static final Duration ACCESS_TTL = Duration.ofMinutes(15);
    static final Duration REMEMBER_TTL = Duration.ofDays(30);

    private final Environment environment;

    public AuthCookies(Environment environment) {
        this.environment = environment;
    }

    public void issueSession(HttpServletResponse response, String accessToken, String refreshToken, boolean rememberMe) {
        if (accessToken != null && !accessToken.isBlank()) {
            response.addHeader(HttpHeaders.SET_COOKIE, sessionCookie(AuthCookieNames.SESSION, accessToken, ACCESS_TTL).toString());
        }
        if (refreshToken == null || refreshToken.isBlank()) {
            return;
        }
        if (rememberMe) {
            response.addHeader(HttpHeaders.SET_COOKIE, sessionCookie(AuthCookieNames.REFRESH, refreshToken, REMEMBER_TTL).toString());
            response.addHeader(HttpHeaders.SET_COOKIE, sessionCookie(AuthCookieNames.REMEMBER, "1", REMEMBER_TTL).toString());
        } else {
            response.addHeader(HttpHeaders.SET_COOKIE, sessionCookie(AuthCookieNames.REFRESH, refreshToken, null).toString());
            response.addHeader(HttpHeaders.SET_COOKIE, clear(AuthCookieNames.REMEMBER).toString());
        }
    }

    public void rememberFlag(HttpServletResponse response, boolean rememberMe) {
        if (rememberMe) {
            response.addHeader(HttpHeaders.SET_COOKIE, sessionCookie(AuthCookieNames.REMEMBER, "1", REMEMBER_TTL).toString());
        } else {
            response.addHeader(HttpHeaders.SET_COOKIE, clear(AuthCookieNames.REMEMBER).toString());
        }
    }

    public void clear(HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, clear(AuthCookieNames.SESSION).toString());
        response.addHeader(HttpHeaders.SET_COOKIE, clear(AuthCookieNames.REFRESH).toString());
        response.addHeader(HttpHeaders.SET_COOKIE, clear(AuthCookieNames.REMEMBER).toString());
    }

    public String read(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie cookie : cookies) {
            if (name.equals(cookie.getName()) && cookie.getValue() != null && !cookie.getValue().isBlank()) {
                return cookie.getValue();
            }
        }
        return null;
    }

    public boolean resolveRememberMe(HttpServletRequest request, Boolean explicit) {
        if (explicit != null) {
            return explicit;
        }
        Object attribute = request.getAttribute(AuthCookieNames.REMEMBER_ME_ATTRIBUTE);
        if (attribute instanceof Boolean flag) {
            return flag;
        }
        return "1".equals(read(request, AuthCookieNames.REMEMBER));
    }

    private ResponseCookie sessionCookie(String name, String value, Duration maxAge) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(secure())
                .path("/")
                .sameSite(sameSite());
        if (maxAge != null) {
            builder.maxAge(maxAge);
        }
        return builder.build();
    }

    private ResponseCookie clear(String name) {
        return ResponseCookie.from(name, "")
                .httpOnly(true)
                .secure(secure())
                .path("/")
                .sameSite(sameSite())
                .maxAge(0)
                .build();
    }

    private boolean secure() {
        return environment.acceptsProfiles(Profiles.of("prod", "staging"));
    }

    private String sameSite() {
        String configured = environment.getProperty("app.cookie.same-site", "Lax");
        return configured == null || configured.isBlank() ? "Lax" : configured;
    }
}
