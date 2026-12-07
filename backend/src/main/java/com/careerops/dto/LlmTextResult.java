package com.careerops.dto;

/** Plain-text completion plus structured token usage from a single LLM call. */
public record LlmTextResult(String text, LlmTokenUsage usage) {
    public int totalTokens() {
        return usage != null ? usage.totalTokens() : 0;
    }
}
