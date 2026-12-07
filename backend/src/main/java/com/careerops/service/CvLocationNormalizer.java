package com.careerops.service;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pulls a trailing city/country out of tagline mashups like
 * "Shaping Success Stories Dublin, Ireland".
 */
final class CvLocationNormalizer {

    private static final Pattern CITY_COUNTRY = Pattern.compile(
        "(?i)\\b((?:Dublin|London|Hyderabad|Cork|Galway|Manchester|Berlin|Paris|Amsterdam|New York|San Francisco|Toronto|Sydney|Bengaluru|Bangalore|Remote)"
            + "(?:,\\s*(?:Ireland|UK|USA|United States|India|Germany|France|Spain|Netherlands|Canada|Australia))?)\\s*$"
    );

    private static final Pattern GENERIC_CITY_COUNTRY = Pattern.compile(
        "(?i)\\b([A-Z][A-Za-z.'-]{1,40}(?:\\s+[A-Z][A-Za-z.'-]{1,40})?,\\s*"
            + "(?:Ireland|UK|USA|United States|India|Germany|France|Spain|Netherlands|Canada|Australia))\\s*$"
    );

    private CvLocationNormalizer() {}

    static String trailingCityCountry(String text) {
        if (text == null || text.isBlank()) {
            return "";
        }
        String trimmed = text.trim();
        Matcher known = CITY_COUNTRY.matcher(trimmed);
        if (known.find()) {
            return known.group(1).trim();
        }
        Matcher generic = GENERIC_CITY_COUNTRY.matcher(trimmed);
        if (generic.find()) {
            return generic.group(1).trim();
        }
        return "";
    }

    /** Prefer city/country only; drop company taglines glued onto location. */
    static String normalizeProfileLocation(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String clipped = raw.trim();
        if (clipped.length() > 100) {
            clipped = clipped.substring(0, 100).trim();
        }
        String city = trailingCityCountry(clipped);
        if (!city.isBlank()) {
            return city;
        }
        if (clipped.equalsIgnoreCase("remote") || clipped.equalsIgnoreCase("hybrid")) {
            return clipped;
        }
        // Short place-looking values stay; long taglines without a city are rejected.
        if (clipped.split("\\s+").length <= 4) {
            return clipped;
        }
        return null;
    }
}
