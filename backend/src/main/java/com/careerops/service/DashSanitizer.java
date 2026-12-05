package com.careerops.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.node.TextNode;

/**
 * Strips Unicode em dashes (U+2014) and en dashes (U+2013) from AI text so they
 * never reach saved skill runs or the UI. Em dash becomes {@code " - "}; en dash
 * becomes {@code "-"}.
 */
public final class DashSanitizer {

    private static final char EM_DASH = '\u2014';
    private static final char EN_DASH = '\u2013';

    private DashSanitizer() {}

    /** Replace em/en dashes in plain text. Null-safe. */
    public static String sanitize(String text) {
        if (text == null || text.isEmpty()) {
            return text;
        }
        if (text.indexOf(EM_DASH) < 0 && text.indexOf(EN_DASH) < 0) {
            return text;
        }
        StringBuilder sb = new StringBuilder(text.length() + 8);
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == EM_DASH) {
                sb.append(" - ");
            } else if (c == EN_DASH) {
                sb.append('-');
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    /** Deep-walk a JSON tree and sanitize every textual leaf in place when mutable. */
    public static JsonNode sanitizeJson(JsonNode node) {
        if (node == null || node.isNull() || node.isMissingNode()) {
            return node;
        }
        if (node.isTextual()) {
            String raw = node.asText();
            String cleaned = sanitize(raw);
            return cleaned.equals(raw) ? node : TextNode.valueOf(cleaned);
        }
        if (node instanceof ObjectNode obj) {
            var fields = obj.fields();
            while (fields.hasNext()) {
                var entry = fields.next();
                JsonNode child = entry.getValue();
                JsonNode cleaned = sanitizeJson(child);
                if (cleaned != child) {
                    obj.set(entry.getKey(), cleaned);
                }
            }
            return obj;
        }
        if (node instanceof ArrayNode arr) {
            for (int i = 0; i < arr.size(); i++) {
                JsonNode child = arr.get(i);
                JsonNode cleaned = sanitizeJson(child);
                if (cleaned != child) {
                    arr.set(i, cleaned);
                }
            }
            return arr;
        }
        return node;
    }

    /** Sanitize every string in an array; returns a new array. */
    public static String[] sanitizeAll(String[] values) {
        if (values == null || values.length == 0) {
            return values;
        }
        String[] out = new String[values.length];
        for (int i = 0; i < values.length; i++) {
            out[i] = sanitize(values[i]);
        }
        return out;
    }
}
