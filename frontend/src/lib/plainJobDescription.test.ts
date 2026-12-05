import { describe, expect, it } from 'vitest';
import { decodeHtmlEntities, plainJobDescription } from './plainJobDescription';

describe('decodeHtmlEntities', () => {
  it('decodes common named and numeric entities', () => {
    expect(decodeHtmlEntities('A&nbsp;B &amp; C')).toBe('A\u00a0B & C');
    expect(decodeHtmlEntities('&quot;hi&quot; &#39;there&#39;')).toBe('"hi" \'there\'');
    expect(decodeHtmlEntities('&lt;tag&gt; &mdash; &ndash; &rsquo;')).toBe('<tag> \u2014 \u2013 \u2019');
  });
});

describe('plainJobDescription', () => {
  it('decodes entities and collapses non-breaking spaces', () => {
    const raw = 'Build&nbsp;&nbsp;APIs &amp; services&mdash;fast.';
    expect(plainJobDescription(raw)).toBe('Build APIs & services\u2014fast.');
  });

  it('decodes double-encoded entities', () => {
    expect(plainJobDescription('React&amp;nbsp;TypeScript')).toBe('React TypeScript');
  });

  it('strips HTML tags and decodes entities inside them', () => {
    const raw = '<p>We need React&nbsp;&amp;&nbsp;TypeScript</p><p>Remote&mdash;hybrid</p>';
    const plain = plainJobDescription(raw);
    expect(plain).not.toMatch(/&[a-z]+;/i);
    expect(plain).toContain('React & TypeScript');
    expect(plain).toContain('Remote\u2014hybrid');
  });

  it('decodes escaped markup then strips the resulting tags', () => {
    const raw = '&lt;p&gt;Hello&nbsp;world&lt;/p&gt;';
    expect(plainJobDescription(raw)).toBe('Hello world');
  });
});
