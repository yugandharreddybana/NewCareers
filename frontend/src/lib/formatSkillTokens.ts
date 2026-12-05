/** Compact label for per-run LLM token usage, e.g. "4k tokens used to generate this". */
export function formatSkillTokens(totalTokens: number | null | undefined): string | null {
  if (totalTokens == null || totalTokens <= 0) {
    return null;
  }
  if (totalTokens >= 1000) {
    const rounded = Math.round(totalTokens / 1000);
    return `${rounded}k tokens used to generate this`;
  }
  return `${totalTokens} tokens used to generate this`;
}

/** Short suffix for version history pills, e.g. "4k". */
export function formatSkillTokensCompact(totalTokens: number | null | undefined): string | null {
  if (totalTokens == null || totalTokens <= 0) {
    return null;
  }
  if (totalTokens >= 1000) {
    return `${Math.round(totalTokens / 1000)}k`;
  }
  return String(totalTokens);
}

/** Accessible detail string with exact token count and optional input/output split. */
export function formatTokenBreakdown(
  totalTokens: number | null | undefined,
  inputTokens?: number | null,
  outputTokens?: number | null,
): string | null {
  if (totalTokens == null || totalTokens <= 0) {
    return null;
  }
  const exact = `${totalTokens.toLocaleString()} tokens used`;
  if (
    typeof inputTokens === 'number' &&
    inputTokens >= 0 &&
    typeof outputTokens === 'number' &&
    outputTokens >= 0
  ) {
    return `${exact} (${inputTokens.toLocaleString()} input / ${outputTokens.toLocaleString()} output)`;
  }
  return exact;
}
