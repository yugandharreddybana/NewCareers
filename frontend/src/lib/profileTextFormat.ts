const BULLET_PREFIX = /^[\s]*(?:[•\-\u2013\u2014*]|\d+[.)])\s+/;

/**
 * One bullet per hard break. Soft wraps (lowercase continuation, previous
 * bullet not ended) stay on the same point.
 */
export function splitDescriptionBullets(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const bullets: string[] = [];
  for (const raw of normalized.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const marked = BULLET_PREFIX.test(line);
    const stripped = line.replace(BULLET_PREFIX, '').trim();
    if (!stripped) continue;

    const prev = bullets[bullets.length - 1];
    const continues =
      !marked
      && prev
      && !/[.!?]$/.test(prev)
      && /^[a-z(,0-9]/.test(stripped);

    if (continues) {
      bullets[bullets.length - 1] = `${prev} ${stripped}`;
    } else {
      bullets.push(stripped);
    }
  }
  return bullets;
}

export function joinDescriptionBullets(bullets: string[]): string {
  return bullets.map(b => b.trim()).filter(Boolean).join('\n');
}
