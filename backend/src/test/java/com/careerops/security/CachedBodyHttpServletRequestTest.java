package com.careerops.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class CachedBodyHttpServletRequestTest {

    @Test
    @DisplayName("replayed JSON body can be read after upstream consume")
    void replayedJsonBodyIsReadable() throws Exception {
        byte[] body = "{\"rememberMe\":true}".getBytes(StandardCharsets.UTF_8);

        MockHttpServletRequest original = new MockHttpServletRequest("POST", "/auth/login");
        original.setServletPath("/auth/login");
        original.setContentType("application/json");

        CachedBodyHttpServletRequest replayable = new CachedBodyHttpServletRequest(original, body);

        assertThat(replayable.getInputStream().readAllBytes()).isEqualTo(body);
        assertThat(replayable.getContentLength()).isEqualTo(body.length);
    }
}
