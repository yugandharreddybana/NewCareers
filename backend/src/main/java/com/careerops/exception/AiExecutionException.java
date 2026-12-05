package com.careerops.exception;

/**
 * Explicit, non-silent AI execution failure carrying a user-safe message
 * and structured error classification for failover and quota protection.
 */
public class AiExecutionException extends RuntimeException {

    public enum ErrorKind {
        TIMEOUT,
        PROVIDER_UNAVAILABLE,
        RATE_LIMITED,
        INVALID_OUTPUT,
        QUALITY_REJECTED,
        BUDGET_EXHAUSTED
    }

    private final ErrorKind kind;
    private final String userSafeMessage;

    public AiExecutionException(ErrorKind kind, String userSafeMessage) {
        super(userSafeMessage);
        this.kind = kind;
        this.userSafeMessage = userSafeMessage;
    }

    public AiExecutionException(ErrorKind kind, String userSafeMessage, Throwable cause) {
        super(userSafeMessage, cause);
        this.kind = kind;
        this.userSafeMessage = userSafeMessage;
    }

    public ErrorKind getKind() {
        return kind;
    }

    public String getUserSafeMessage() {
        return userSafeMessage;
    }
}
