package com.careerops.config;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PublishedSeedLoginGuardTest {

    /** Checksums of the applied seed migrations. Editing them breaks prod Flyway. */
    private static final String V110_SHA256 =
            "7168013a1b2a09a2f76bc736c6688ce304f1b196def6ab85d05577920811b504";
    private static final String V118_SHA256 =
            "ca530a1bc3e1d3e1788e893feee1026a7eb4d35748d9991dcb7eab3533b83542";

    @Test
    void deployedProfilesRejectKnownSeedPasswords() {
        assertTrue(PublishedSeedLoginGuard.mustReject(new String[]{"prod"}));
        assertTrue(PublishedSeedLoginGuard.mustReject(new String[]{"staging", "cache"}));
        assertTrue(PublishedSeedLoginGuard.mustReject(new String[]{"prod", "dev"}));
        assertFalse(PublishedSeedLoginGuard.mustReject(new String[]{}));
        assertFalse(PublishedSeedLoginGuard.mustReject(null));
        assertFalse(PublishedSeedLoginGuard.mustReject(new String[]{"openapi"}));
        assertThrows(IllegalStateException.class, () -> PublishedSeedLoginGuard.assertClear(true, 1));
    }

    @Test
    void localProfilesKeepTheH2AndDevSeeds() {
        assertFalse(PublishedSeedLoginGuard.mustReject(new String[]{"test"}));
        assertFalse(PublishedSeedLoginGuard.mustReject(new String[]{"dev", "cache"}));
        PublishedSeedLoginGuard.assertClear(false, 2);
        PublishedSeedLoginGuard.assertClear(true, 0);
    }

    @Test
    void appliedSeedMigrationsStayByteForByte() throws Exception {
        assertEquals(V110_SHA256, sha256(migration("V110__postgres_dev_user_seed.sql")));
        assertEquals(V118_SHA256, sha256(migration("V118__e2e_test_user_seed.sql")));
    }

    @Test
    void v143RetiresPublishedHashesOutsideLocalDev() throws IOException {
        String sql = Files.readString(migration("V143__neutralize_published_seed_logins.sql"));
        assertTrue(sql.contains(PublishedSeedLoginGuard.DEV_EMAIL));
        assertTrue(sql.contains(PublishedSeedLoginGuard.E2E_EMAIL));
        assertTrue(sql.contains(PublishedSeedLoginGuard.DEV_PASSWORD_HASH));
        assertTrue(sql.contains(PublishedSeedLoginGuard.E2E_PASSWORD_HASH));
        assertTrue(sql.contains(PublishedSeedLoginGuard.RETIRED_PASSWORD_HASH));
        assertTrue(sql.contains("SET password_hash"));
        assertTrue(sql.contains("'USER'"));
        assertTrue(sql.contains("${environment}"));
        assertTrue(sql.contains("<> 'dev'"));
        assertFalse(sql.contains("Password:"));
    }

    private static Path migration(String name) {
        Path direct = Path.of("src/main/resources/db/migration").resolve(name);
        if (Files.isRegularFile(direct)) {
            return direct;
        }
        Path nested = Path.of("backend/src/main/resources/db/migration").resolve(name);
        assertTrue(Files.isRegularFile(nested), "missing " + name);
        return nested;
    }

    private static String sha256(Path file) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(Files.readAllBytes(file));
        return HexFormat.of().formatHex(digest);
    }
}
