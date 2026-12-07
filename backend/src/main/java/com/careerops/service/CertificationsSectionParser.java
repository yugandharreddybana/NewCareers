package com.careerops.service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Parses a Certifications section into unique certification name lines.
 */
final class CertificationsSectionParser {

    private static final int MAX = 20;

    private static final Pattern BULLET = Pattern.compile("^[•\\-*▪►#]+\\s*");

    private static final Pattern NOISE = Pattern.compile(
        "(?i)^(certifications?|certificates?|licenses?|awards?)\\s*:?\\s*$"
    );

    private CertificationsSectionParser() {}

    static List<String> parseEntries(String body) {
        if (body == null || body.isBlank()) {
            return List.of();
        }
        LinkedHashSet<String> out = new LinkedHashSet<>();
        for (String raw : body.split("\\r?\\n")) {
            String line = BULLET.matcher(raw.strip()).replaceFirst("").trim();
            if (line.isBlank() || NOISE.matcher(line).matches()) {
                continue;
            }
            line = line.replaceAll("\\s{2,}", " ").trim();
            if (line.length() < 3 || line.length() > 200) {
                continue;
            }
            // Drop pure URL-only lines (links belong elsewhere).
            if (line.matches("(?i)^(https?://|www\\.).*")) {
                continue;
            }
            String key = line.toLowerCase(Locale.ROOT);
            boolean dup = out.stream().anyMatch(existing -> existing.toLowerCase(Locale.ROOT).equals(key));
            if (!dup) {
                out.add(line);
            }
            if (out.size() >= MAX) {
                break;
            }
        }
        return List.copyOf(out);
    }
}
