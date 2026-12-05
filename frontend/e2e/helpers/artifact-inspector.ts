import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

export const BANNED_CLICHES = [
  'leveraged',
  'spearheaded',
  'synergies',
  'synergy',
  'passionate about',
  'team player',
  'results-driven',
  'dynamic',
  'go-getter',
  'thought leader',
  'i am writing to express my interest',
  'as a seasoned',
] as const;

export const ALLOWED_CV_HEADINGS = new Set([
  'professional summary',
  'summary',
  'skills',
  'experience',
  'education',
  'certifications',
  'projects',
]);

export const FORBIDDEN_CV_HEADINGS = [
  'professional journey',
  'career history',
  'academic background',
  'toolkit',
  'competencies',
  'credentials',
] as const;

export interface PdfInspectionResult {
  byteLength: number;
  isValidPdfHeader: boolean;
  pageCount: number;
  mediaBoxes: Array<{ width: number; height: number }>;
  isA4: boolean;
  isUsLetter: boolean;
  text: string;
  hasReplacementChars: boolean;
  hasNullBytesInText: boolean;
}

export interface DocxInspectionResult {
  byteLength: number;
  isValidZipMagic: boolean;
  entries: string[];
  hasContentTypes: boolean;
  hasDocumentXml: boolean;
  pageWidthTwips: number | null;
  pageHeightTwips: number | null;
  isA4: boolean;
  isUsLetter: boolean;
  marginsTwips: {
    top: number | null;
    right: number | null;
    bottom: number | null;
    left: number | null;
  };
  marginsValid: boolean;
  text: string;
  hasReplacementChars: boolean;
}

export interface CvHtmlInspectionResult {
  tableCount: number;
  scriptCount: number;
  imgCount: number;
  svgCount: number;
  hasA4PageCss: boolean;
  hasMediaPrint: boolean;
  unresolvedPlaceholders: string[];
  headings: string[];
  invalidHeadings: string[];
  hasAtsSafeFont: boolean;
  plainText: string;
}

function decodePdfLiteralString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]!;
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    const next = raw[i + 1];
    if (next === undefined) break;
    i += 1;
    if (next === 'n') out += '\n';
    else if (next === 'r') out += '\r';
    else if (next === 't') out += '\t';
    else if (next === 'b') out += '\b';
    else if (next === 'f') out += '\f';
    else if (next === '(' || next === ')' || next === '\\') out += next;
    else if (next === '\n' || next === '\r') {
      // line continuation
    } else if (/[0-7]/.test(next)) {
      let oct = next;
      if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1]!)) {
        oct += raw[i + 1]!;
        i += 1;
      }
      if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1]!)) {
        oct += raw[i + 1]!;
        i += 1;
      }
      out += String.fromCharCode(Number.parseInt(oct, 8));
    } else {
      out += next;
    }
  }
  return out;
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, '');
  const padded = clean.length % 2 === 0 ? clean : `${clean}0`;
  const bytes = Buffer.from(padded, 'hex');
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let text = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      text += String.fromCharCode((bytes[i]! << 8) | bytes[i + 1]!);
    }
    return text;
  }
  return bytes.toString('utf8');
}

function extractTextFromPdfContentStream(streamText: string): string {
  const chunks: string[] = [];
  // Parse literal strings inside Tj / ' / " and [...] TJ arrays
  const tjArrayOrSingleRe = /\[((?:[^\]\\]|\\.)*)\]\s*TJ|\(((?:[^()\\]|\\.)*)\)\s*(?:Tj|'|")|<([0-9A-Fa-f\s]+)>\s*(?:Tj|'|")/g;
  let match: RegExpExecArray | null;
  while ((match = tjArrayOrSingleRe.exec(streamText)) !== null) {
    if (match[1] !== undefined) {
      const innerRe = /\(((?:[^()\\]|\\.)*)\)|<([0-9A-Fa-f\s]+)>/g;
      let inner: RegExpExecArray | null;
      let line = '';
      while ((inner = innerRe.exec(match[1])) !== null) {
        if (inner[1] !== undefined) line += decodePdfLiteralString(inner[1]);
        else if (inner[2] !== undefined) line += decodePdfHexString(inner[2]);
      }
      if (line) chunks.push(line);
    } else if (match[2] !== undefined) {
      chunks.push(decodePdfLiteralString(match[2]));
    } else if (match[3] !== undefined) {
      chunks.push(decodePdfHexString(match[3]));
    }
  }
  return chunks.join('\n');
}

function tryPdftotextFallback(buf: Buffer): string {
  let tmpFile = '';
  try {
    tmpFile = path.join(os.tmpdir(), `e2e-pdf-inspect-${Date.now()}-${Math.random().toString(16).slice(2)}.pdf`);
    fs.writeFileSync(tmpFile, buf);
    const out = execFileSync('pdftotext', ['-enc', 'UTF-8', tmpFile, '-'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    });
    return out.trim();
  } catch {
    return '';
  } finally {
    if (tmpFile) {
      try {
        fs.unlinkSync(tmpFile);
      } catch {
        // ignore cleanup failure
      }
    }
  }
}

export function inspectPdfBuffer(buf: Buffer): PdfInspectionResult {
  const header = buf.subarray(0, 5).toString('ascii');
  const isValidPdfHeader = header === '%PDF-';
  const latin1 = buf.toString('latin1');

  const mediaBoxes: Array<{ width: number; height: number }> = [];
  const mediaBoxRe = /\/MediaBox\s*\[\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\]/g;
  let mbMatch: RegExpExecArray | null;
  while ((mbMatch = mediaBoxRe.exec(latin1)) !== null) {
    const x1 = Number.parseFloat(mbMatch[1]!);
    const y1 = Number.parseFloat(mbMatch[2]!);
    const x2 = Number.parseFloat(mbMatch[3]!);
    const y2 = Number.parseFloat(mbMatch[4]!);
    mediaBoxes.push({
      width: Math.abs(x2 - x1),
      height: Math.abs(y2 - y1),
    });
  }

  const pageMatches = latin1.match(/\/Type\s*\/Page(?![s\w])/g);
  const pageCount = pageMatches ? pageMatches.length : Math.max(mediaBoxes.length, 0);

  const isA4 =
    mediaBoxes.length > 0 &&
    mediaBoxes.every(
      b => Math.abs(b.width - 595.28) <= 5 && Math.abs(b.height - 841.89) <= 5,
    );
  const isUsLetter = mediaBoxes.some(
    b => Math.abs(b.width - 612) <= 5 && Math.abs(b.height - 792) <= 5,
  );

  const extractedParts: string[] = [];
  const streamRe = /<<([\s\S]*?)>>\s*stream\r?\n([\s\S]*?)endstream/g;
  let stMatch: RegExpExecArray | null;
  while ((stMatch = streamRe.exec(latin1)) !== null) {
    const dict = stMatch[1] ?? '';
    let rawStream = stMatch[2] ?? '';
    if (rawStream.endsWith('\r\n')) rawStream = rawStream.slice(0, -2);
    else if (rawStream.endsWith('\n')) rawStream = rawStream.slice(0, -1);

    let decoded = rawStream;
    if (/\/FlateDecode\b/.test(dict)) {
      try {
        const compressed = Buffer.from(rawStream, 'latin1');
        decoded = zlib.inflateSync(compressed).toString('utf8');
      } catch {
        try {
          const compressed = Buffer.from(rawStream, 'latin1');
          decoded = zlib.inflateRawSync(compressed).toString('utf8');
        } catch {
          decoded = '';
        }
      }
    } else {
      decoded = Buffer.from(rawStream, 'latin1').toString('utf8');
    }

    if (decoded && (decoded.includes('Tj') || decoded.includes('TJ') || decoded.includes('BT'))) {
      const part = extractTextFromPdfContentStream(decoded);
      if (part.trim()) extractedParts.push(part);
    }
  }

  let text = extractedParts.join('\n').trim();
  if (!text) {
    text = tryPdftotextFallback(buf);
  }

  return {
    byteLength: buf.length,
    isValidPdfHeader,
    pageCount,
    mediaBoxes,
    isA4,
    isUsLetter,
    text,
    hasReplacementChars: text.includes('\uFFFD'),
    hasNullBytesInText: text.includes('\x00'),
  };
}

function unescapeXml(xml: string): string {
  return xml
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)));
}

function readZipEntries(buf: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  // Locate End of Central Directory (PK\x05\x06) from the end
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i -= 1) {
    if (
      buf[i] === 0x50 &&
      buf[i + 1] === 0x4b &&
      buf[i + 2] === 0x05 &&
      buf[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset >= 0) {
    const totalEntries = buf.readUInt16LE(eocdOffset + 10);
    const cdOffset = buf.readUInt32LE(eocdOffset + 16);
    let ptr = cdOffset;
    for (let idx = 0; idx < totalEntries && ptr + 46 <= buf.length; idx += 1) {
      if (buf.readUInt32LE(ptr) !== 0x02014b50) break;
      const compressionMethod = buf.readUInt16LE(ptr + 10);
      const compressedSize = buf.readUInt32LE(ptr + 20);
      const fileNameLen = buf.readUInt16LE(ptr + 28);
      const extraLen = buf.readUInt16LE(ptr + 30);
      const commentLen = buf.readUInt16LE(ptr + 32);
      const localHeaderOffset = buf.readUInt32LE(ptr + 42);
      const fileName = buf.subarray(ptr + 46, ptr + 46 + fileNameLen).toString('utf8');

      if (localHeaderOffset + 30 <= buf.length && buf.readUInt32LE(localHeaderOffset) === 0x04034b50) {
        const lNameLen = buf.readUInt16LE(localHeaderOffset + 26);
        const lExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
        const compressedData = buf.subarray(dataStart, dataStart + compressedSize);
        if (compressionMethod === 0) {
          entries.set(fileName, compressedData);
        } else if (compressionMethod === 8) {
          entries.set(fileName, zlib.inflateRawSync(compressedData));
        }
      }

      ptr += 46 + fileNameLen + extraLen + commentLen;
    }
    return entries;
  }

  // Fallback: scan local file headers (for non-data-descriptor entries)
  let offset = 0;
  while (offset + 30 <= buf.length && buf.readUInt32LE(offset) === 0x04034b50) {
    const compressionMethod = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const fileNameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const fileName = buf.subarray(offset + 30, offset + 30 + fileNameLen).toString('utf8');
    const dataStart = offset + 30 + fileNameLen + extraLen;
    const compressedData = buf.subarray(dataStart, dataStart + compressedSize);
    if (compressionMethod === 0) {
      entries.set(fileName, compressedData);
    } else if (compressionMethod === 8) {
      entries.set(fileName, zlib.inflateRawSync(compressedData));
    }
    offset = dataStart + compressedSize;
  }
  return entries;
}

export function inspectDocxBuffer(buf: Buffer): DocxInspectionResult {
  const isValidZipMagic =
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    buf[2] === 0x03 &&
    buf[3] === 0x04;

  const map = isValidZipMagic ? readZipEntries(buf) : new Map<string, Buffer>();
  const entries = Array.from(map.keys());
  const hasContentTypes = map.has('[Content_Types].xml');
  const documentXmlBuf = map.get('word/document.xml');
  const hasDocumentXml = Boolean(documentXmlBuf);
  const xml = documentXmlBuf ? documentXmlBuf.toString('utf8') : '';

  let pageWidthTwips: number | null = null;
  let pageHeightTwips: number | null = null;
  const pgSzMatch = xml.match(/<w:pgSz\b([^>]*)\/?>/);
  if (pgSzMatch && pgSzMatch[1]) {
    const wMatch = pgSzMatch[1].match(/\bw:w="(\d+)"/);
    const hMatch = pgSzMatch[1].match(/\bw:h="(\d+)"/);
    if (wMatch?.[1]) pageWidthTwips = Number.parseInt(wMatch[1], 10);
    if (hMatch?.[1]) pageHeightTwips = Number.parseInt(hMatch[1], 10);
  }

  const marginsTwips: DocxInspectionResult['marginsTwips'] = {
    top: null,
    right: null,
    bottom: null,
    left: null,
  };
  const pgMarMatch = xml.match(/<w:pgMar\b([^>]*)\/?>/);
  if (pgMarMatch && pgMarMatch[1]) {
    const attrs = pgMarMatch[1];
    const readAttr = (name: string): number | null => {
      const m = attrs.match(new RegExp(`\\bw:${name}="(\\d+)"`));
      return m?.[1] ? Number.parseInt(m[1], 10) : null;
    };
    marginsTwips.top = readAttr('top');
    marginsTwips.right = readAttr('right');
    marginsTwips.bottom = readAttr('bottom');
    marginsTwips.left = readAttr('left');
  }

  const marginsValid =
    marginsTwips.top !== null &&
    marginsTwips.top >= 720 &&
    marginsTwips.right !== null &&
    marginsTwips.right >= 720 &&
    marginsTwips.bottom !== null &&
    marginsTwips.bottom >= 720 &&
    marginsTwips.left !== null &&
    marginsTwips.left >= 720;

  const isA4 =
    pageWidthTwips !== null &&
    pageHeightTwips !== null &&
    Math.abs(pageWidthTwips - 11906) <= 20 &&
    Math.abs(pageHeightTwips - 16838) <= 20;

  const isUsLetter =
    pageWidthTwips !== null &&
    pageHeightTwips !== null &&
    Math.abs(pageWidthTwips - 12240) <= 20 &&
    Math.abs(pageHeightTwips - 15840) <= 20;

  const paragraphs: string[] = [];
  const pParts = xml.split(/<\/w:p>/);
  for (const p of pParts) {
    const tMatches = p.match(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g);
    if (!tMatches) continue;
    const line = tMatches
      .map(node => {
        const inner = node.replace(/^<w:t(?:\s[^>]*)?>/, '').replace(/<\/w:t>$/, '');
        return unescapeXml(inner);
      })
      .join('');
    if (line.trim()) paragraphs.push(line.trim());
  }
  const text = paragraphs.join('\n');

  return {
    byteLength: buf.length,
    isValidZipMagic,
    entries,
    hasContentTypes,
    hasDocumentXml,
    pageWidthTwips,
    pageHeightTwips,
    isA4,
    isUsLetter,
    marginsTwips,
    marginsValid,
    text,
    hasReplacementChars: text.includes('\uFFFD'),
  };
}

export function inspectCvHtml(html: string): CvHtmlInspectionResult {
  const tableCount = (html.match(/<table\b/gi) ?? []).length;
  const scriptCount = (html.match(/<script\b/gi) ?? []).length;
  const imgCount = (html.match(/<img\b/gi) ?? []).length;
  const svgCount = (html.match(/<svg\b/gi) ?? []).length;

  const hasA4PageCss = /@page\s*\{[^}]*size\s*:\s*a4\b/is.test(html);
  const hasMediaPrint = /@media\s+print\b/i.test(html);

  const unresolvedPlaceholders = html.match(/\{\{[^}]+\}\}/g) ?? [];

  const headings: string[] = [];
  const h2Re = /<h2\b[^>]*>([\s\S]*?)<\/h2>/gi;
  let hMatch: RegExpExecArray | null;
  while ((hMatch = h2Re.exec(html)) !== null) {
    const clean = (hMatch[1] ?? '').replace(/<[^>]+>/g, '').trim();
    if (clean) headings.push(clean);
  }

  const invalidHeadings = headings.filter(
    h =>
      !ALLOWED_CV_HEADINGS.has(h.toLowerCase()) ||
      FORBIDDEN_CV_HEADINGS.some(bad => h.toLowerCase() === bad),
  );

  const hasAtsSafeFont =
    /font-family\s*:[^;]*(Arial|Calibri|Cambria|Georgia|Times New Roman|sans-serif)/i.test(html);

  const plainText = html
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  return {
    tableCount,
    scriptCount,
    imgCount,
    svgCount,
    hasA4PageCss,
    hasMediaPrint,
    unresolvedPlaceholders,
    headings,
    invalidHeadings,
    hasAtsSafeFont,
    plainText,
  };
}

export function countSentences(text: string): number {
  const normalized = text
    .replace(/\b(e\.g|i\.e|vs|Dr|Mr|Mrs|Ms|Prof|Inc|Ltd|St)\./gi, '$1<DOT>')
    .replace(/\b(Node|Next|React|Vue|Nuxt|Express|Nest|Three)\.js\b/gi, '$1<DOT>js')
    .replace(/\bASP\.NET\b/gi, 'ASP<DOT>NET')
    .replace(/(\d)\.(\d)/g, '$1<DOT>$2')
    .trim();
  if (!normalized) return 0;
  const parts = normalized
    .split(/[.!?]+(?=\s+|$)/)
    .map(s => s.trim())
    .filter(Boolean);
  return parts.length;
}

export function findBannedCliches(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const phrase of BANNED_CLICHES) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, 'i');
    if (re.test(lower)) {
      found.push(phrase);
    }
  }
  return found;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export interface CvRuleCheckOptions {
  expectedKeywords?: string[];
  minKeywordMatches?: number;
  expectedEmployers?: string[];
  forbiddenHallucinations?: string[];
  requireExactThreeSentences?: boolean;
}

export function assertCvSkillRules(
  data: {
    summary?: string;
    keywordsAdded?: string[];
    sections?: Array<{ name: string; original?: string; rewritten?: string }>;
    warnings?: string[];
  },
  opts: CvRuleCheckOptions = {},
): { violations: string[]; sentenceCount: number; clichesFound: string[] } {
  const violations: string[] = [];
  const summary = data.summary ?? '';
  const sentenceCount = countSentences(summary);

  if (opts.requireExactThreeSentences !== false && sentenceCount !== 3) {
    violations.push(`Expected exactly 3 sentences in CV summary, got ${sentenceCount}: "${summary}"`);
  }

  const allRewrittenText = [
    summary,
    ...(data.sections ?? []).map(s => s.rewritten ?? ''),
  ].join('\n');

  const clichesFound = findBannedCliches(allRewrittenText);
  if (clichesFound.length > 0) {
    violations.push(`Banned clichés found in CV: ${clichesFound.join(', ')}`);
  }

  if (/\{\{[^}]+\}\}|\[Your Name\]|\[Current Company\]/i.test(allRewrittenText)) {
    violations.push('Unresolved placeholder found in tailored CV content');
  }

  if (opts.expectedKeywords && opts.expectedKeywords.length > 0) {
    const minMatches = opts.minKeywordMatches ?? Math.min(3, opts.expectedKeywords.length);
    const haystack = `${allRewrittenText}\n${(data.keywordsAdded ?? []).join(' ')}`.toLowerCase();
    const matched = opts.expectedKeywords.filter(k => haystack.includes(k.toLowerCase()));
    if (matched.length < minMatches) {
      violations.push(
        `Expected >=${minMatches} JD keywords in CV, matched ${matched.length} (${matched.join(', ')})`,
      );
    }
  }

  if (opts.expectedEmployers) {
    const expSection =
      (data.sections ?? []).find(s => /experience/i.test(s.name))?.rewritten ?? allRewrittenText;
    for (const employer of opts.expectedEmployers) {
      if (!expSection.toLowerCase().includes(employer.toLowerCase())) {
        violations.push(`Missing real employer in Experience: "${employer}"`);
      }
    }
  }

  if (opts.forbiddenHallucinations) {
    const expAndSkills = (data.sections ?? [])
      .filter(s => /experience|skills|summary/i.test(s.name))
      .map(s => s.rewritten ?? '')
      .join('\n')
      .toLowerCase();
    for (const term of opts.forbiddenHallucinations) {
      const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(expAndSkills)) {
        violations.push(`Hallucinated unheld skill/term "${term}" found in CV Experience/Skills`);
      }
    }
  }

  return { violations, sentenceCount, clichesFound };
}

export interface CoverLetterRuleCheckOptions {
  candidateName: string;
  companyName: string;
  roleTitle: string;
  expectedKeywords?: string[];
  minKeywordMatches?: number;
  forbiddenHallucinations?: string[];
}

export function assertCoverLetterRules(
  data: {
    letter?: string;
    toneIndicator?: string;
    personalisationHighlights?: string[];
    wordCount?: number;
  },
  opts: CoverLetterRuleCheckOptions,
): { violations: string[]; wordCount: number; proseParagraphCount: number; clichesFound: string[] } {
  const violations: string[] = [];
  const letter = (data.letter ?? '').trim();
  const wordCount = countWords(letter);

  if (!letter) {
    violations.push('Cover letter text is empty');
    return { violations, wordCount: 0, proseParagraphCount: 0, clichesFound: [] };
  }

  if (data.toneIndicator !== 'Professional & Direct') {
    violations.push(`Expected toneIndicator "Professional & Direct", got "${String(data.toneIndicator)}"`);
  }

  if (!Array.isArray(data.personalisationHighlights) || data.personalisationHighlights.length < 2) {
    violations.push('Expected >= 2 personalisationHighlights');
  }

  if (wordCount < 400 || wordCount > 500) {
    violations.push(`Expected cover letter word count 400..500, got ${wordCount}`);
  }

  if (typeof data.wordCount === 'number' && Math.abs(data.wordCount - wordCount) > 5) {
    violations.push(`Reported data.wordCount=${data.wordCount} diverges from computed ${wordCount}`);
  }

  const blocks = letter
    .split(/\n\n+/)
    .map(b => b.trim())
    .filter(Boolean);
  const proseParagraphs = blocks.filter(
    b =>
      !/^Dear\b/i.test(b) &&
      !/^Yours sincerely,/i.test(b) &&
      b.toLowerCase() !== opts.candidateName.toLowerCase(),
  );
  if (proseParagraphs.length < 3 || proseParagraphs.length > 5) {
    violations.push(
      `Expected 3–5 prose paragraphs separated by \\n\\n, got ${proseParagraphs.length}`,
    );
  }

  if (!/^Dear\s+.+,/i.test(letter)) {
    violations.push('Cover letter must start with "Dear ...,"');
  }

  const escapedName = opts.candidateName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const closingRe = new RegExp(`Yours sincerely,\\s*\\n+\\s*${escapedName}\\s*$`);
  if (!closingRe.test(letter)) {
    violations.push(`Cover letter must end with "Yours sincerely,\\n${opts.candidateName}"`);
  }

  if (/\[Your Name\]|\[Candidate Name\]|\[Current Company\]|\[Company\]|\[Role\]|\{\{[^}]+\}\}/i.test(letter)) {
    violations.push('Unresolved placeholder found in cover letter');
  }

  const clichesFound = findBannedCliches(letter);
  if (clichesFound.length > 0) {
    violations.push(`Banned clichés found in cover letter: ${clichesFound.join(', ')}`);
  }

  if (!letter.toLowerCase().includes(opts.companyName.toLowerCase())) {
    violations.push(`Cover letter must mention company "${opts.companyName}"`);
  }

  const coreRoleWords = opts.roleTitle
    .replace(/\([^)]*\)/g, '')
    .trim()
    .toLowerCase();
  if (!letter.toLowerCase().includes(coreRoleWords)) {
    violations.push(`Cover letter must mention role "${opts.roleTitle}"`);
  }

  if (opts.expectedKeywords && opts.expectedKeywords.length > 0) {
    const minMatches = opts.minKeywordMatches ?? Math.min(3, opts.expectedKeywords.length);
    const lower = letter.toLowerCase();
    const matched = opts.expectedKeywords.filter(k => lower.includes(k.toLowerCase()));
    if (matched.length < minMatches) {
      violations.push(
        `Expected >=${minMatches} JD skills in cover letter, matched ${matched.length} (${matched.join(', ')})`,
      );
    }
  }

  if (opts.forbiddenHallucinations) {
    const lower = letter.toLowerCase();
    for (const term of opts.forbiddenHallucinations) {
      const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(lower)) {
        violations.push(`Hallucinated unheld skill "${term}" claimed in cover letter`);
      }
    }
  }

  return {
    violations,
    wordCount,
    proseParagraphCount: proseParagraphs.length,
    clichesFound,
  };
}
