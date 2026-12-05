package com.careerops.security;

/**
 * Browser session cookies previously set by the Express BFF.
 */
public final class AuthCookieNames {

    public static final String SESSION = "co_session";
    public static final String REFRESH = "co_refresh";
    public static final String REMEMBER = "co_remember";
    public static final String CSRF = "co_csrf";

    public static final String REMEMBER_ME_ATTRIBUTE = "rememberMe";

    private AuthCookieNames() {
    }
}
