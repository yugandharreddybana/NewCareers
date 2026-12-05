package com.careerops.security;

import com.careerops.repository.UserRepository;
import io.jsonwebtoken.Jwts;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtSessionFilterTest {

    private static final String USER_ID = "00000000-0000-0000-0000-000000000001";

    @Mock
    private JwtService jwt;

    @Mock
    private UserRepository users;

    private JwtSessionFilter filter;

    @BeforeEach
    void setUp() {
        filter = new JwtSessionFilter(jwt, new PublicPathPolicy(new MockEnvironment()), users, new AuthCookies(new MockEnvironment()));
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("public /health does not require a token")
    void publicPathSkipsAuth() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/health");
        request.setServletPath("/health");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(chain.getRequest()).isNotNull();
        assertThat(response.getStatus()).isEqualTo(200);
    }

    @Test
    @DisplayName("missing token is 401")
    void missingToken() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/profile");
        request.setServletPath("/profile");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(chain.getRequest()).isNull();
        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getContentAsString()).contains("no token");
    }

    @Test
    @DisplayName("bad token is 401")
    void badToken() throws Exception {
        when(jwt.validate("nope")).thenThrow(new io.jsonwebtoken.JwtException("bad"));
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/profile");
        request.setServletPath("/profile");
        request.addHeader("Authorization", "Bearer nope");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(chain.getRequest()).isNull();
        assertThat(response.getStatus()).isEqualTo(401);
    }

    @Test
    @DisplayName("session cookie authenticates and does not trust a user id header")
    void cookieAuthenticates() throws Exception {
        when(jwt.validate("good")).thenReturn(Jwts.claims().subject(USER_ID).build());
        when(users.findById(UUID.fromString(USER_ID))).thenReturn(Optional.empty());

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/profile");
        request.setServletPath("/profile");
        request.setCookies(new jakarta.servlet.http.Cookie(AuthCookieNames.SESSION, "good"));
        request.addHeader("X-Internal-User-Id", "00000000-0000-0000-0000-000000000099");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(chain.getRequest()).isNotNull();
        assertThat(request.getAttribute("userId")).isEqualTo(USER_ID);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    @DisplayName("two-factor challenge tokens are not session tokens")
    void rejectsTwoFactorChallenge() throws Exception {
        when(jwt.validate(anyString())).thenReturn(
                Jwts.claims().subject(USER_ID).add("purpose", "2fa_challenge").build());
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/profile");
        request.setServletPath("/profile");
        request.addHeader("Authorization", "Bearer challenge");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertThat(chain.getRequest()).isNull();
        assertThat(response.getStatus()).isEqualTo(401);
    }
}
