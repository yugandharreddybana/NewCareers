package com.careerops.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * The frontend calls {@code /api/v1/...}. Controllers are mapped without {@code /v1}.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class V1PrefixFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        chain.doFilter(new StripV1Request(request), response);
    }

    static String strip(String path) {
        if (path == null || path.isEmpty()) {
            return path;
        }
        if ("/v1".equals(path)) {
            return "/";
        }
        if (path.startsWith("/v1/")) {
            return path.substring(3);
        }
        return path;
    }

    private static final class StripV1Request extends HttpServletRequestWrapper {

        private StripV1Request(HttpServletRequest request) {
            super(request);
        }

        @Override
        public String getServletPath() {
            return strip(super.getServletPath());
        }

        @Override
        public String getPathInfo() {
            return strip(super.getPathInfo());
        }

        @Override
        public String getRequestURI() {
            String context = super.getContextPath() == null ? "" : super.getContextPath();
            String uri = super.getRequestURI();
            String rest = uri.startsWith(context) ? uri.substring(context.length()) : uri;
            return context + strip(rest);
        }
    }
}
