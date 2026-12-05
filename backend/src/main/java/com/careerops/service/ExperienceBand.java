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
        String both = norm(title) + " " + norm(description);
        String titled = norm(title);
        if (hasTerm(both, "intern") || hasTerm(both, "internship") || hasTerm(both, "internships")) return 0;
        if (hasTerm(both, "junior") || hasTerm(both, "juniors") || hasTerm(both, "graduate") || hasTerm(both, "graduates")
                || hasTerm(both, "entry level") || hasTerm(both, "entry-level")) return 1;
        if (hasTerm(both, "mid-level") || hasTerm(both, "mid level")) return 2;
        if (hasTerm(titled, "staff") || hasTerm(titled, "principal") || hasTerm(titled, "head of")
                || hasTerm(titled, "lead")) return 4;
        if (hasTerm(both, "senior")) return 3;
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
