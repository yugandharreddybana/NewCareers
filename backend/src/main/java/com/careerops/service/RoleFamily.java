package com.careerops.service;

import java.util.Locale;
import java.util.Set;

public final class RoleFamily {

    private static final Set<String> STOP = Set.of(
            "developer", "engineer", "software", "senior", "junior", "lead", "staff", "principal");

    private RoleFamily() {}

    public static String classify(String title) {
        String n = norm(title);
        if (n.contains("fullstack") || n.contains("full stack") || n.contains("full-stack")) {
            return "fullstack";
        }
        if (n.contains("frontend") || n.contains("front end") || n.contains("front-end")) {
            return "frontend";
        }
        if (n.contains("backend") || n.contains("back end") || n.contains("back-end")) {
            return "backend";
        }
        return "other";
    }

    public static boolean matches(String jobTitle, String[] targetRoles) {
        if (jobTitle == null || targetRoles == null) return false;
        String jobFamily = classify(jobTitle);
        for (String role : targetRoles) {
            if (role == null || role.isBlank()) continue;
            String targetFamily = classify(role);
            if (!"other".equals(jobFamily) || !"other".equals(targetFamily)) {
                if (jobFamily.equals(targetFamily) && !"other".equals(jobFamily)) return true;
                continue;
            }
            if (otherTokensMatch(jobTitle, role)) return true;
        }
        return false;
    }

    private static boolean otherTokensMatch(String jobTitle, String role) {
        String title = norm(jobTitle);
        String[] parts = norm(role).split(" ");
        int significant = 0;
        int tokens = 0;
        for (String part : parts) {
            if (part.isBlank()) continue;
            tokens++;
            if (STOP.contains(part)) continue;
            significant++;
            if (!title.contains(part)) return false;
        }
        if (significant > 0) return true;
        if (tokens == 0) return false;
        for (String part : parts) {
            if (part.isBlank()) continue;
            if (!title.contains(part)) return false;
        }
        return true;
    }

    private static String norm(String raw) {
        return raw == null ? "" : raw.toLowerCase(Locale.ROOT).replace('_', ' ').trim();
    }
}
