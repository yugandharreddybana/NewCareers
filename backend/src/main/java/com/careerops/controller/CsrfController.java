package com.careerops.controller;

import com.careerops.security.CsrfCookieFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Production makes {@code co_csrf} HttpOnly. The browser reads the token from this response.
 */
@RestController
@RequestMapping({"/csrf", "/v1/csrf"})
public class CsrfController {

    @GetMapping
    public Map<String, String> token(HttpServletRequest request, HttpServletResponse response) {
        Object issued = request.getAttribute(CsrfCookieFilter.TOKEN_ATTRIBUTE);
        String token = issued instanceof String value ? value : "";
        response.setHeader("X-CSRF-Token", token);
        return Map.of("token", token);
    }
}
