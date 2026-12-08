package com.careerops.service;

import java.text.Normalizer;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pre-process extracted resume text before section parsing / AI:
 * Unicode homoglyphs & ligatures, whitespace, and bare-domain URL schemes.
 */
public final class CvResumeTextNormalizer {

    private static final Map<Character, String> HOMOGLYPHS = new LinkedHashMap<>();

    static {
        // Greek capitals that commonly leak into PDF fonts for Latin names
        HOMOGLYPHS.put('\u0391', "A"); // Α
        HOMOGLYPHS.put('\u0392', "B"); // Β
        HOMOGLYPHS.put('\u0395', "E"); // Ε
        HOMOGLYPHS.put('\u0397', "H"); // Η
        HOMOGLYPHS.put('\u0399', "I"); // Ι
        HOMOGLYPHS.put('\u039A', "K"); // Κ
        HOMOGLYPHS.put('\u039C', "M"); // Μ
        HOMOGLYPHS.put('\u039D', "N"); // Ν
        HOMOGLYPHS.put('\u039F', "O"); // Ο
        HOMOGLYPHS.put('\u03A1', "P"); // Ρ
        HOMOGLYPHS.put('\u03A4', "T"); // Τ
        HOMOGLYPHS.put('\u03A5', "Y"); // Υ
        HOMOGLYPHS.put('\u03A7', "X"); // Χ
        HOMOGLYPHS.put('\u03B1', "a");
        HOMOGLYPHS.put('\u03B2', "b");
        HOMOGLYPHS.put('\u03BF', "o");
        // common ligatures
        HOMOGLYPHS.put('\uFB01', "fi");
        HOMOGLYPHS.put('\uFB02', "fl");
    }

    private static final Pattern BARE_URL = Pattern.compile(
            "(?i)(?<![\\w@/])("
                    + "(?:linkedin\\.com/in/[\\w\\-.%/]+)"
                    + "|(?:github\\.com/[\\w.\\-/%]+)"
                    + "|(?:gitlab\\.com/[\\w.\\-/%]+)"
                    + "|(?:[\\w.-]+\\.(?:onrender\\.com|vercel\\.app|netlify\\.app|github\\.io)(?:/[\\w.\\-/%]*)?)"
                    + "|(?:www\\.[\\w.-]+\\.[a-z]{2,}(?:/[\\w.\\-/%]*)?)"
                    + ")");

    private CvResumeTextNormalizer() {}

    public static String normalize(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        String text = Normalizer.normalize(raw, Normalizer.Form.NFKC);
        StringBuilder sb = new StringBuilder(text.length());
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            String mapped = HOMOGLYPHS.get(c);
            if (mapped != null) {
                sb.append(mapped);
                continue;
            }
            switch (c) {
                case '\u00A0', '\u202F', '\u2007', '\u2009' -> sb.append(' '); // nbsp / thin spaces
                case '\u2018', '\u2019', '\u201A', '\u2032' -> sb.append('\'');
                case '\u201C', '\u201D', '\u201E', '\u2033' -> sb.append('"');
                case '\u2013', '\u2014', '\u2212' -> sb.append('-'); // en/em/minus → ASCII hyphen
                case '\u2022', '\u25CF', '\u25A0' -> sb.append('•');
                default -> sb.append(c);
            }
        }
        text = sb.toString()
                .replace("\r\n", "\n")
                .replace('\r', '\n')
                .replaceAll("[ \\t\\x0B\\f]+", " ")
                .replaceAll(" *\\n *", "\n")
                .replaceAll("\\n{3,}", "\n\n")
                .trim();
        return normalizeBareUrls(text);
    }

    public static String normalizeUrl(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        String t = raw.trim().replaceAll("[.,;:)\\]]+$", "");
        if (t.isBlank()) {
            return "";
        }
        String lower = t.toLowerCase(Locale.ROOT);
        if (lower.startsWith("http://") || lower.startsWith("https://")) {
            return t;
        }
        if (lower.startsWith("www.") || looksLikeHost(lower)) {
            return "https://" + t.replaceFirst("(?i)^https?://", "");
        }
        return t;
    }

    private static String normalizeBareUrls(String text) {
        Matcher m = BARE_URL.matcher(text);
        StringBuffer out = new StringBuffer();
        while (m.find()) {
            String url = m.group(1);
            String lower = url.toLowerCase(Locale.ROOT);
            String replacement = lower.startsWith("http") ? url : "https://" + url;
            m.appendReplacement(out, Matcher.quoteReplacement(replacement));
        }
        m.appendTail(out);
        return out.toString();
    }

    private static boolean looksLikeHost(String lower) {
        return lower.contains("linkedin.com/")
                || lower.contains("github.com/")
                || lower.contains("gitlab.com/")
                || lower.contains("onrender.com")
                || lower.contains("vercel.app")
                || lower.contains("netlify.app")
                || lower.contains("github.io");
    }
}
