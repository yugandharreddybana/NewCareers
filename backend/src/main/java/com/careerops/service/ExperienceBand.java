package com.careerops.service;

import java.util.Locale;
import java.util.regex.Pattern;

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
        if (hasTerm(n, "intern") || hasTerm(n, "internship") || hasTerm(n, "internships")) return 0;
        if (hasTerm(n, "junior") || hasTerm(n, "juniors") || hasTerm(n, "graduate") || hasTerm(n, "graduates")
                || hasTerm(n, "entry level") || hasTerm(n, "entry-level")) return 1;
        if (hasTerm(n, "mid-level") || hasTerm(n, "mid level")) return 2;
        if (hasTerm(n, "staff") || hasTerm(n, "principal") || hasTerm(n, "head of")) return 4;
        if (hasTerm(n, "lead")) return 4;
        if (hasTerm(n, "senior")) return 3;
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

    private static boolean hasTerm(String text, String term) {
        return Pattern.compile("\\b" + Pattern.quote(term) + "\\b").matcher(text).find();
    }
}
