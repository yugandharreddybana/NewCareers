package com.careerops.config;

import com.careerops.ratelimit.IpRateLimitFilter;
import com.careerops.ratelimit.RateLimitFilter;
import com.careerops.security.CsrfCookieFilter;
import com.careerops.security.JwtSessionFilter;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;

@Configuration(proxyBeanMethods = false)
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final CsrfCookieFilter csrfCookieFilter;
    private final JwtSessionFilter jwtSessionFilter;
    private final IpRateLimitFilter ipRateLimitFilter;
    private final RateLimitFilter rateLimitFilter;
    private final com.careerops.security.CorrelationIdFilter correlationIdFilter;
    private final com.careerops.security.IdempotencyFilter idempotencyFilter;
    private final com.careerops.security.PublicPathPolicy publicPathPolicy;
    private final org.springframework.core.env.Environment env;

    @Value("${app.csp.policy:default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'}")
    private String contentSecurityPolicy;

    public SecurityConfig(CsrfCookieFilter csrfCookieFilter,
                          JwtSessionFilter jwtSessionFilter,
                          IpRateLimitFilter ipRateLimitFilter,
                          RateLimitFilter rateLimitFilter,
                          com.careerops.security.CorrelationIdFilter correlationIdFilter,
                          com.careerops.security.IdempotencyFilter idempotencyFilter,
                          com.careerops.security.PublicPathPolicy publicPathPolicy,
                          org.springframework.core.env.Environment env) {
        this.csrfCookieFilter = csrfCookieFilter;
        this.jwtSessionFilter = jwtSessionFilter;
        this.ipRateLimitFilter = ipRateLimitFilter;
        this.rateLimitFilter = rateLimitFilter;
        this.correlationIdFilter = correlationIdFilter;
        this.idempotencyFilter = idempotencyFilter;
        this.publicPathPolicy = publicPathPolicy;
        this.env = env;
    }

    /** These filters run inside the security chain. Do not also register them as servlet filters. */
    @Bean
    public FilterRegistrationBean<CsrfCookieFilter> csrfCookieFilterRegistration(CsrfCookieFilter filter) {
        FilterRegistrationBean<CsrfCookieFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public FilterRegistrationBean<JwtSessionFilter> jwtSessionFilterRegistration(JwtSessionFilter filter) {
        FilterRegistrationBean<JwtSessionFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        // Spring's session CSRF is off. Browser CSRF is the double-submit cookie in CsrfCookieFilter.
        http.csrf(c -> c.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .headers(h -> {
                h.httpStrictTransportSecurity(s -> s
                        .requestMatcher(org.springframework.security.web.util.matcher.AnyRequestMatcher.INSTANCE)
                        .maxAgeInSeconds(31536000)
                        .includeSubDomains(true));
                h.contentTypeOptions(c -> {});
                h.frameOptions(f -> f.deny());
                h.contentSecurityPolicy(c -> c.policyDirectives(contentSecurityPolicy));
                h.referrerPolicy(r -> r.policy(
                        org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN));
                h.permissionsPolicy(p -> p.policy("camera=(), microphone=(), geolocation=()"));
            })
            .authorizeHttpRequests(a -> a
                .requestMatchers(this::isPublicServletPath).permitAll()
                .anyRequest().authenticated()
            )

            // Order: correlation → IP rate limit → CSRF → JWT session → rate limit → idempotency.
            // Anchoring each filter explicitly matters: filters added at the same position keep
            // registration order, so rate limiting and idempotency must sit after JWT auth.
            .addFilterBefore(correlationIdFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(ipRateLimitFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(csrfCookieFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(jwtSessionFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterAfter(rateLimitFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterAfter(idempotencyFilter, RateLimitFilter.class);

        if (env.acceptsProfiles(org.springframework.core.env.Profiles.of("prod"))) {
            http.requiresChannel(c -> c.anyRequest().requiresSecure());
        }

        return http.build();
    }

    /** Matches public routes whether the servlet path is /auth/... or /v1/auth/... */
    private boolean isPublicServletPath(HttpServletRequest request) {
        return publicPathPolicy.isPublic(request);
    }
}
