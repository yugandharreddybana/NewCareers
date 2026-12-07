package com.careerops.config;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.Arrays;

/**
 * Fail fast when unsafe dev-mode flags are enabled under the production profile.
 */
@Configuration
public class ProductionSafetyConfig {

    @Bean
    ApplicationRunner resendDevModeProdGuard(Environment env) {
        return (ApplicationArguments args) -> {
            boolean prodOrStaging = Arrays.asList(env.getActiveProfiles()).contains("prod")
                    || Arrays.asList(env.getActiveProfiles()).contains("staging");
            boolean devMode = env.getProperty("resend.dev-mode", Boolean.class, false);
            if (prodOrStaging && devMode) {
                throw new IllegalStateException(
                        "resend.dev-mode must be false when the prod or staging profile is active");
            }
        };
    }

    @Bean
    ApplicationRunner publishedSeedLoginGuard(Environment env, JdbcTemplate jdbc) {
        return (ApplicationArguments args) -> {
            if (!PublishedSeedLoginGuard.mustReject(env.getActiveProfiles())) {
                return;
            }
            Long matches = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM careerops.users "
                            + "WHERE lower(email) IN (?, ?) AND password_hash IN (?, ?)",
                    Long.class,
                    PublishedSeedLoginGuard.DEV_EMAIL,
                    PublishedSeedLoginGuard.E2E_EMAIL,
                    PublishedSeedLoginGuard.DEV_PASSWORD_HASH,
                    PublishedSeedLoginGuard.E2E_PASSWORD_HASH);
            PublishedSeedLoginGuard.assertClear(true, matches == null ? 0 : matches);
        };
    }

    @Bean
    ApplicationRunner corsProdGuard(Environment env) {
        return (ApplicationArguments args) -> {
            boolean prod = Arrays.asList(env.getActiveProfiles()).contains("prod");
            if (!prod) {
                return;
            }
            String origins = env.getProperty("cors.allowed.origins");
            if (origins == null || origins.isBlank()) {
                throw new IllegalStateException(
                        "FATAL: cors.allowed.origins must be set when the prod profile is active "
                                + "(no localhost default is applied in production).");
            }
            for (String origin : origins.split(",")) {
                String o = origin.trim();
                if (o.isBlank()) {
                    continue;
                }
                if (o.contains("localhost") || o.contains("127.0.0.1") || o.contains("0.0.0.0")) {
                    throw new IllegalStateException(
                            "FATAL: cors.allowed.origins must not contain localhost origins in prod: " + o);
                }
            }
        };
    }
}
