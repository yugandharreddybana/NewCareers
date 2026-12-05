package com.careerops.security;

import com.careerops.model.User;
import com.careerops.repository.UserRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

/**
 * Authenticates browser calls from the {@code co_session} cookie or a Bearer access token.
 * The access token is verified here. Callers cannot supply a user id header.
 */
@Component
public class JwtSessionFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtSessionFilter.class);

    private final JwtService jwt;
    private final PublicPathPolicy publicPathPolicy;
    private final UserRepository users;
    private final AuthCookies cookies;

    public JwtSessionFilter(JwtService jwt,
                            PublicPathPolicy publicPathPolicy,
                            UserRepository users,
                            AuthCookies cookies) {
        this.jwt = jwt;
        this.publicPathPolicy = publicPathPolicy;
        this.users = users;
        this.cookies = cookies;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {

        String path = ServletPathNormalizer.normalize(req);
        if (publicPathPolicy.isPublic(path)) {
            chain.doFilter(req, res);
            return;
        }

        String token = readToken(req);
        if (token == null) {
            reject(res, "Unauthorized - no token provided");
            return;
        }

        Claims claims;
        try {
            claims = jwt.validate(token);
        } catch (Exception e) {
            log.warn("JWT verification failed on path={} from IP={}", path, req.getRemoteAddr());
            reject(res, "Invalid or expired session");
            return;
        }

        if ("2fa_challenge".equals(claims.get("purpose", String.class))) {
            reject(res, "Invalid or expired session");
            return;
        }

        String userId = claims.getSubject();
        UUID parsed;
        try {
            parsed = UUID.fromString(userId);
        } catch (IllegalArgumentException e) {
            reject(res, "Invalid or expired session");
            return;
        }

        String roleAuthority = users.findById(parsed)
                .map(User::getRole)
                .map(role -> "ROLE_" + role.name())
                .orElse("ROLE_USER");

        var auth = new UsernamePasswordAuthenticationToken(
                userId, null, List.of(new SimpleGrantedAuthority(roleAuthority)));
        SecurityContextHolder.getContext().setAuthentication(auth);
        req.setAttribute("userId", userId);
        MDC.put("userId", userId);
        try {
            chain.doFilter(req, res);
        } finally {
            MDC.remove("userId");
            SecurityContextHolder.clearContext();
        }
    }

    private String readToken(HttpServletRequest req) {
        String header = req.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String bearer = header.substring(7).trim();
            if (!bearer.isEmpty()) {
                return bearer;
            }
        }
        return cookies.read(req, AuthCookieNames.SESSION);
    }

    private static void reject(HttpServletResponse res, String message) throws IOException {
        res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        res.setContentType("application/json");
        res.getWriter().write("{\"error\":\"" + message + "\"}");
    }
}
