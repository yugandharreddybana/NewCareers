package com.careerops.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

class CsrfCookieFilterTest {

    @Test
    @DisplayName("strict mode rejects a mutating call without X-CSRF-Token")
    void strictRejectsMissingHeader() throws Exception {
        CsrfCookieFilter filter = strictFilter();
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/jobs/fetch");
        request.setServletPath("/jobs/fetch");
        request.setCookies(new jakarta.servlet.http.Cookie(AuthCookieNames.CSRF, "abc"));
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(chain.getRequest()).isNull();
        assertThat(response.getStatus()).isEqualTo(403);
        assertThat(response.getContentAsString()).contains("Token missing");
    }

    @Test
    @DisplayName("strict mode accepts a matching X-CSRF-Token")
    void strictAcceptsMatch() throws Exception {
        CsrfCookieFilter filter = strictFilter();
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/jobs/fetch");
        request.setServletPath("/jobs/fetch");
        request.setCookies(new jakarta.servlet.http.Cookie(AuthCookieNames.CSRF, "abc"));
        request.addHeader("X-CSRF-Token", "abc");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(chain.getRequest()).isNotNull();
        assertThat(response.getStatus()).isEqualTo(200);
    }

    @Test
    @DisplayName("stripe webhook is exempt")
    void webhookExempt() throws Exception {
        CsrfCookieFilter filter = strictFilter();
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/billing/webhook");
        request.setServletPath("/billing/webhook");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(chain.getRequest()).isNotNull();
    }

    private static CsrfCookieFilter strictFilter() {
        CsrfCookieFilter filter = new CsrfCookieFilter(new MockEnvironment());
        ReflectionTestUtils.setField(filter, "strictProperty", true);
        return filter;
    }
}
