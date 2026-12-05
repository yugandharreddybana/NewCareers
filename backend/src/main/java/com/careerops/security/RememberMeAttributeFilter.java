package com.careerops.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Copies {@code rememberMe} off the JSON body before the controller consumes the stream.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RememberMeAttributeFilter extends OncePerRequestFilter {

    private final ObjectMapper mapper;

    public RememberMeAttributeFilter(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {

        String contentType = request.getContentType();
        boolean multipart = contentType != null && contentType.toLowerCase().startsWith("multipart/");
        if (multipart || !"POST".equalsIgnoreCase(request.getMethod()) || !isAuthWrite(request)) {
            chain.doFilter(request, response);
            return;
        }

        byte[] body = request.getInputStream().readAllBytes();
        if (rememberMe(body)) {
            request.setAttribute(AuthCookieNames.REMEMBER_ME_ATTRIBUTE, Boolean.TRUE);
        }
        chain.doFilter(body.length == 0 ? request : new CachedBodyHttpServletRequest(request, body), response);
    }

    private static boolean isAuthWrite(HttpServletRequest request) {
        String path = ServletPathNormalizer.normalize(request);
        return path.startsWith("/auth/");
    }

    private boolean rememberMe(byte[] body) {
        if (body.length == 0) {
            return false;
        }
        try {
            JsonNode node = mapper.readTree(body);
            return node.path("rememberMe").asBoolean(false);
        } catch (IOException e) {
            return false;
        }
    }
}
