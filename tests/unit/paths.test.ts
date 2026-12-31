import { describe, expect, it } from 'vitest';
import { withBase, absoluteUrl } from '../../src/utils/paths';
import { siteConfig } from '../../src/config/site.config';

describe('withBase', () => {
  it('joins base and path', () => {
    expect(withBase('/', '/amamus/')).toBe('/amamus/');
    expect(withBase('/impressum/', '/amamus/')).toBe('/amamus/impressum/');
    expect(withBase('impressum/', '/amamus/')).toBe('/amamus/impressum/');
    expect(withBase('/amamus/impressum/', '/amamus/')).toBe('/amamus/impressum/'); // already-based paths are NOT double-prefixed (idempotent)
  });
  it('uses siteConfig base by default', () => {
    expect(withBase('/datenschutz/')).toBe(`${siteConfig.base}datenschutz/`);
  });
  it('handles query strings and hashes', () => {
    expect(withBase('/x/?a=1#h', '/amamus/')).toBe('/amamus/x/?a=1#h');
  });
});

describe('absoluteUrl', () => {
  it('builds canonical absolute URL for an explicit alternative origin+base (function-level coverage)', () => {
    expect(absoluteUrl('/impressum/', 'https://example.com', '/amamus/')).toBe(
      'https://example.com/amamus/impressum/'
    );
    expect(absoluteUrl('/', 'https://example.com/', '/amamus/')).toBe('https://example.com/amamus/');
  });
  it('handles the root base', () => {
    expect(absoluteUrl('/impressum/', 'https://example.com', '/')).toBe('https://example.com/impressum/');
    expect(withBase('/impressum/', '/')).toBe('/impressum/');
    expect(withBase('/', '/')).toBe('/');
  });
  it('defaults to siteConfig (production: https://amamus.net at the domain root)', () => {
    expect(absoluteUrl('/')).toBe('https://amamus.net/');
    expect(absoluteUrl('/impressum/')).toBe('https://amamus.net/impressum/');
  });
});
