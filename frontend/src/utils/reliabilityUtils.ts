/**
 * UI helpers for employment-permit sponsor reliability tiers and scores.
 */

export function getTierColor(tier: string): string {
  switch (tier?.toUpperCase()) {
    case 'ELITE':
      return 'text-amber-600 dark:text-amber-400';
    case 'STRONG':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'CONSISTENT':
      return 'text-sky-600 dark:text-sky-400';
    case 'OCCASIONAL':
      return 'text-on-surface-variant';
    case 'NEW':
      return 'text-violet-600 dark:text-violet-400';
    case 'INACTIVE':
    default:
      return 'text-on-surface-variant';
  }
}

export function getTierBadgeClass(tier: string): string {
  switch (tier?.toUpperCase()) {
    case 'ELITE':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    case 'STRONG':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
    case 'CONSISTENT':
      return 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300';
    case 'OCCASIONAL':
      return 'bg-surface-container text-on-surface-variant dark:bg-surface-container-high dark:text-on-surface-variant';
    case 'NEW':
      return 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300';
    case 'INACTIVE':
    default:
      return 'bg-surface-container-low text-on-surface-variant dark:bg-surface-container dark:text-on-surface-variant';
  }
}

export function getTierLabel(tier: string): string {
  switch (tier?.toUpperCase()) {
    case 'ELITE':
      return '🏆 Elite Sponsor';
    case 'STRONG':
      return '⭐ Strong Sponsor';
    case 'CONSISTENT':
      return '✅ Consistent';
    case 'OCCASIONAL':
      return '📊 Occasional';
    case 'NEW':
      return '🆕 New to Dataset';
    case 'INACTIVE':
    default:
      return '⚪ No Recent Record';
  }
}

export function getTierDescription(tier: string): string {
  switch (tier?.toUpperCase()) {
    case 'ELITE':
      return 'Sponsored permits 90%+ of years on record';
    case 'STRONG':
      return 'Consistently active across most years';
    case 'CONSISTENT':
      return 'Regularly appears in permit data';
    case 'OCCASIONAL':
      return 'Appeared in some years, gaps in others';
    case 'NEW':
      return 'First appeared in the last 2 years';
    case 'INACTIVE':
    default:
      return 'Not found in recent permit data';
  }
}

/** Display whole-number score (e.g. 94.2 → "94"). */
export function formatReliabilityScore(score: number): string {
  if (!Number.isFinite(score)) return '-';
  return String(Math.round(score));
}

export function getScoreColor(score: number): string {
  if (score > 75) return 'text-emerald-600 dark:text-emerald-400';
  if (score >= 50) return 'text-amber-600 dark:text-amber-400';
  return 'text-red-600 dark:text-red-400';
}
