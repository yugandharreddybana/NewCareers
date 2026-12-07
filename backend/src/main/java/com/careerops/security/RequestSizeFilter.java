package com.careerops.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Limits the size of HTTP request bodies to prevent DoS via large payloads.
 * Multipart limits are handled by Spring/Tomcat properties; this filter covers
 * JSON and other non-multipart bodies.
 */
@Component
public class RequestSizeFilter extends OncePerRequestFilter {

    private static final long DEFAULT_MAX_BODY_BYTES = 256 * 1024; // 256 KB

    private final long maxBodyBytes;

    public RequestSizeFilter(Environment environment) {
        this.maxBodyBytes = environment.getProperty("app.max-request-body-bytes", Long.class,
                DEFAULT_MAX_BODY_BYTES);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        String contentType = request.getContentType();
        boolean multipart = contentType != null && contentType.toLowerCase().startsWith("multipart/");

        if (!multipart) {
            long contentLength = request.getContentLengthLong();
            if (contentLength > 0 && contentLength > maxBodyBytes) {
                response.setStatus(HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE);
                response.setContentType("application/json");
                response.getWriter().write(
                        "{\"error\":\"Request body too large. Maximum allowed: " + maxBodyBytes + " bytes.\"}");
                return;
            }
        }

        filterChain.doFilter(request, response);
    }
}
