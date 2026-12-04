package com.careerops.service;

import com.careerops.model.UserProfile;
import com.careerops.security.AesGcmCodec;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public final class RoleQueryCatalog {

    private RoleQueryCatalog() {}

    public static List<String> queries(List<UserProfile> profiles) {
        Set<String> seen = new LinkedHashSet<>();
        List<String> out = new ArrayList<>();
        if (profiles == null) return out;
        for (UserProfile profile : profiles) {
            if (profile == null || !Boolean.TRUE.equals(profile.getOnboarded())) continue;
            if (profile.getTargetRoles() == null) continue;
            for (String role : profile.getTargetRoles()) {
                String query = canonical(role);
                if (query == null) continue;
                if (seen.add(query.toLowerCase(Locale.ROOT))) out.add(query);
            }
        }
        return out;
    }

    private static String canonical(String role) {
        if (role == null || role.isBlank()) return null;
        String trimmed = role.trim();
        if (AesGcmCodec.looksEncrypted(trimmed)) return null;
        return switch (RoleFamily.classify(trimmed)) {
            case "frontend" -> "Frontend Developer";
            case "backend" -> "Backend Developer";
            case "fullstack" -> "Full Stack Developer";
            default -> trimmed;
        };
    }
}
