package com.careerops.service;

import java.util.Locale;

public final class ExperienceBand {

    private ExperienceBand() {}

    public static int ofProfile(String level) {
        String n = norm(level);
        if (n.isBlank()) return -1;
        if (n.contains("intern")) return 0;
        if (n.contains("entry") || n.contains("junior") || n.contains("graduate")) return 1;
        if (n.contains("mid")) return 2;
        if (n.contains("senior")) return 3;
        if (n.contains("lead") || n.contains("staff") || n.contains("principal")) return 4;
        return -1;
    }

    public static int ofJob(String title, String description) {
        String n = norm(title) + " " + norm(description);
        if (n.contains("intern")) return 0;
        if (n.contains("junior") || n.contains("graduate") || n.contains("entry level") || n.contains("entry-level")) return 1;
        if (n.contains("mid-level") || n.contains("mid level")) return 2;
        if (n.contains("staff") || n.contains("principal") || n.contains("head of")) return 4;
        if (n.contains("lead")) return 4;
        if (n.contains("senior")) return 3;
        return -1;
    }

    public static boolean compatible(int user, int job) {
        if (user < 0 || job < 0) return true;
        return Math.abs(user - job) <= 1;
    }

    public static int points(int user, int job) {
        if (!compatible(user, job)) return 0;
        if (user < 0 || job < 0) return 8;
        return user == job ? 15 : 8;
    }

    private static String norm(String raw) {
        return raw == null ? "" : raw.toLowerCase(Locale.ROOT);
    }
}
