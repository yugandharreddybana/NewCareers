import { cleanJobDescriptionText, preprocessJobDescription } from '@/lib/jobDescriptionFormat';

const ENTITY_RE = /&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g;
const HTML_TAG_RE = /<[a-z][\s\S]*>/i;

/** Common named entities seen in scraped job postings. */
const NAMED_ENTITIES: Record<string, string> = {
  nbsp: '\u00a0',
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  mdash: '\u2014',
  ndash: '\u2013',
  rsquo: '\u2019',
  lsquo: '\u2018',
  rdquo: '\u201D',
  ldquo: '\u201C',
  hellip: '\u2026',
  bull: '\u2022',
  trade: '\u2122',
  copy: '\u00A9',
  reg: '\u00AE',
};

/** Decode HTML character references without interpreting markup as a document. */
export function decodeHtmlEntities(text: string): string {
  if (!text || !text.includes('&')) return text;
  return text.replace(ENTITY_RE, (entity, body: string) => {
    if (body[0] === '#') {
      const code =
        body[1] === 'x' || body[1] === 'X'
          ? Number.parseInt(body.slice(2), 16)
          : Number.parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code < 0) return entity;
      try {
        return String.fromCodePoint(code);
      } catch {
        return entity;
      }
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
  });
}

function stripHtmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  doc.querySelectorAll('p, li, h1, h2, h3, h4, div').forEach(el => {
    el.insertAdjacentText('beforebegin', '\n');
  });
  return doc.body?.textContent ?? html;
}

function hasHtmlEntities(text: string): boolean {
  ENTITY_RE.lastIndex = 0;
  return ENTITY_RE.test(text);
}

/**
 * Decode entities (including double-encoded forms like `&amp;nbsp;`), then strip
 * tags if present. `&nbsp;` becomes a normal space via cleanJobDescriptionText.
 */
function sanitizeJobDescriptionRaw(raw: string): string {
  let text = raw;
  // Up to 3 passes: `&amp;nbsp;` → `&nbsp;` → `\u00a0`, and `&lt;p&gt;` → `<p>`.
  for (let i = 0; i < 3 && hasHtmlEntities(text); i += 1) {
    const decoded = decodeHtmlEntities(text);
    if (decoded === text) break;
    text = decoded;
  }
  if (HTML_TAG_RE.test(text)) {
    text = stripHtmlToText(text);
  }
  return text;
}

/** Strip HTML and normalize whitespace for job posting display. */
export function plainJobDescription(raw: string | undefined | null): string {
  if (!raw?.trim()) return '';
  return preprocessJobDescription(cleanJobDescriptionText(sanitizeJobDescriptionRaw(raw)));
}

export function hasUsableJobDescription(raw: string | undefined | null): boolean {
  return plainJobDescription(raw).length >= 80;
}
