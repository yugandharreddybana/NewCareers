package com.careerops.service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Parses a Certifications section into unique certification entries (name + issuer).
 * Supports bullets, pipe-delimited rows, and wrapped "(Issuer)" items.
 */
final class CertificationsSectionParser {

    private static final int MAX = 40;

    private static final Pattern BULLET = Pattern.compile("^[•\\-*▪►#]+\\s*");

    private static final Pattern NOISE = Pattern.compile(
        "(?i)^(certifications?|certificates?|licenses?(?:\\s*&\\s*certifications?)?|awards?)\\s*:?\\s*$"
    );

    private static final Pattern ISSUER_PAREN = Pattern.compile("^(.*?)\\s*\\(([^)]{2,40})\\)\\s*$");

    private CertificationsSectionParser() {}

    record ParsedCertification(String name, String issuer) {}

    static List<String> parseEntries(String body) {
        return parseNamedEntries(body).stream().map(ParsedCertification::name).toList();
    }

    static List<ParsedCertification> parseNamedEntries(String body) {
        if (body == null || body.isBlank()) {
            return List.of();
        }
        LinkedHashSet<String> seen = new LinkedHashSet<>();
        List<ParsedCertification> out = new ArrayList<>();
        for (String chunk : expandChunks(body)) {
            ParsedCertification entry = parseOne(chunk);
            if (entry == null) {
                continue;
            }
            String key = entry.name().toLowerCase(Locale.ROOT);
            if (!seen.add(key)) {
                continue;
            }
            out.add(entry);
            if (out.size() >= MAX) {
                break;
            }
        }
        return List.copyOf(out);
    }

    private static List<String> expandChunks(String body) {
        List<String> chunks = new ArrayList<>();
        for (String raw : body.split("\\r?\\n")) {
            String line = BULLET.matcher(raw.strip()).replaceFirst("").trim();
            if (line.isBlank() || NOISE.matcher(line).matches()) {
                continue;
            }
            if (line.matches("(?i)^(https?://|www\\.).*")) {
                continue;
            }
            if (line.contains("|")) {
                for (String part : line.split("\\|")) {
                    String p = part.trim();
                    if (!p.isBlank()) {
                        chunks.add(p);
                    }
                }
            } else {
                // Split glued "(Issuer) NextCert" wraps when a delimiter was dropped.
                Matcher glued = Pattern.compile("(\\)\\s+)(?=[A-Z])").matcher(line);
                if (glued.find() && line.indexOf('(') != line.lastIndexOf('(')) {
                    int splitAt = glued.start() + 1;
                    chunks.add(line.substring(0, splitAt).trim());
                    chunks.add(line.substring(splitAt).trim());
                } else {
                    chunks.add(line);
                }
            }
        }
        return chunks;
    }

    private static ParsedCertification parseOne(String raw) {
        String line = raw.replaceAll("\\s{2,}", " ").trim();
        if (line.length() < 3 || line.length() > 220) {
            return null;
        }
        String name = line;
        String issuer = "";
        Matcher m = ISSUER_PAREN.matcher(line);
        if (m.matches()) {
            name = m.group(1).trim();
            issuer = m.group(2).trim();
        }
        if (name.isBlank()) {
            return null;
        }
        return new ParsedCertification(name, issuer);
    }
}
