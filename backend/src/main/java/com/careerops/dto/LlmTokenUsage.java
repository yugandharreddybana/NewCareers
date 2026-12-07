package com.careerops.dto;

/**
 * Structured token usage and cost metadata returned by LLM providers.
 */
public record LlmTokenUsage(
        String provider,
        String model,
        int inputTokens,
        int outputTokens,
        int totalTokens,
        double costUsd
) {
    public static final LlmTokenUsage ZERO = new LlmTokenUsage("", "", 0, 0, 0, 0.0);

    public boolean hasUsage() {
        return totalTokens > 0;
    }
}
