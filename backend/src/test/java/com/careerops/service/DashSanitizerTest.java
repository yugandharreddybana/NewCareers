package com.careerops.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class DashSanitizerTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void sanitizeReplacesEmAndEnDashes() {
        assertEquals("A - B", DashSanitizer.sanitize("A\u2014B"));
        assertEquals("15-20", DashSanitizer.sanitize("15\u201320"));
    }

    @Test
    void sanitizeJsonWalksNestedText() {
        ObjectNode root = mapper.createObjectNode();
        root.put("summary", "Strong fit\u2014apply");
        root.putArray("tips").add("Gap\u2014Kafka").add("1\u20132 pages");
        DashSanitizer.sanitizeJson(root);
        assertEquals("Strong fit - apply", root.path("summary").asText());
        assertEquals("Gap - Kafka", root.path("tips").get(0).asText());
        assertEquals("1-2 pages", root.path("tips").get(1).asText());
        assertFalse(root.toString().contains("\u2014"));
        assertFalse(root.toString().contains("\u2013"));
    }
}
