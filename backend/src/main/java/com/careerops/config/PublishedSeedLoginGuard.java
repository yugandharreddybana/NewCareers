package com.careerops.config;

/**
 * V110 and V118 inserted known logins into every Postgres database.
 * Those files are already applied, so {@code V143} retires the hashes
 * outside local {@code dev}, and prod/staging refuse to boot if they remain.
 */
public final class PublishedSeedLoginGuard {

    public static final String DEV_EMAIL = "dev@careerops.ie";
    public static final String E2E_EMAIL = "test@newcareer.com";

    /** bcrypt of the published dev password. Already in V110. */
    public static final String DEV_PASSWORD_HASH =
            "$2a$10$7Msp1neK3hLcWN6p8DMYdedT.UaBxkRc4Svowrq/kWSHu.2QBLGsy";

    /** bcrypt of the published e2e password. Already in V118. */
    public static final String E2E_PASSWORD_HASH =
            "$2b$10$IHxaaMWKd/byJ8IJRd4XM.Pw9RjfP7GbOkHyXqQyDbTkyIFhTn68i";

    /**
     * bcrypt of a random password that was not stored.
     * Login with the published passwords does not match this hash.
     */
    public static final String RETIRED_PASSWORD_HASH =
            "$2a$10$q9esNL69.6.Vulzsc8F7kuKejj527hj07mFGoboZh422Q2xxDDJQG";

    private PublishedSeedLoginGuard() {}

    /** Prod and staging refuse known seed passwords. Local and other profiles do not. */
    public static boolean mustReject(String[] profiles) {
        if (profiles == null) {
            return false;
        }
        for (String profile : profiles) {
            if ("prod".equals(profile) || "staging".equals(profile)) {
                return true;
            }
        }
        return false;
    }

    public static void assertClear(boolean reject, long matchingRows) {
        if (reject && matchingRows > 0) {
            throw new IllegalStateException(
                    "FATAL: published seed logins " + DEV_EMAIL + " / " + E2E_EMAIL
                            + " still have their known password hashes. "
                            + "V143 should have rotated them. Refusing to boot.");
        }
    }
}
