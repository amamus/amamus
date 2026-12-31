import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { siteConfig } from '../../src/config/site.config';

/**
 * Post-removal site-structure regression tests (2026-12-31).
 *
 * The legal-page infrastructure (Impressum, Datenschutzerklärung, publication
 * blockers, draft banners, Organization structured data) was removed because
 * amamus iocum is a private, non-commercial initiative. These tests fail if
 * any of that infrastructure reappears in the build output.
 *
 * Build-output tests are skipped on fresh clones (no dist/) so plain
 * `npm test` passes; run `npm run test:build` to build first, then test.
 */
const distReady = existsSync('dist/index.html');
const DIST = 'dist';

const TEXT_EXT = ['.html', '.css', '.js', '.mjs', '.xml', '.txt', '.svg', '.webmanifest'];

function collectTextFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...collectTextFiles(full));
    else if (TEXT_EXT.some((ext) => entry.endsWith(ext))) out.push(full);
  }
  return out.sort();
}

describe.skipIf(!distReady)('site structure after legal-infrastructure removal', () => {
  it('ships no legal pages', () => {
    expect(existsSync('dist/impressum/index.html')).toBe(false);
    expect(existsSync('dist/datenschutz/index.html')).toBe(false);
    expect(existsSync('dist/impressum.html')).toBe(false);
    expect(existsSync('dist/datenschutz.html')).toBe(false);
  });

  it('contains no publication blockers, draft banners or legal markers anywhere in dist', () => {
    const offenders: string[] = [];
    for (const file of collectTextFiles(DIST)) {
      const content = readFileSync(file, 'utf8');
      for (const marker of ['PUBLICATION BLOCKER', 'legal-blocker', 'legal-draft-banner', 'legal-links']) {
        if (content.includes(marker)) offenders.push(`${file}: contains '${marker}'`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('contains no links to the removed legal pages', () => {
    const offenders: string[] = [];
    for (const file of collectTextFiles(DIST)) {
      if (!file.endsWith('.html')) continue;
      const content = readFileSync(file, 'utf8');
      if (content.includes('/impressum') || content.includes('/datenschutz')) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('emits no schema.org Organization structured data (private initiative, not an organization)', () => {
    for (const file of collectTextFiles(DIST)) {
      if (!file.endsWith('.html')) continue;
      expect(readFileSync(file, 'utf8')).not.toContain('schema.org/Organization');
      expect(readFileSync(file, 'utf8')).not.toContain('itemscope');
    }
  });

  it('sitemap lists exactly the home page', () => {
    const xml = readFileSync('dist/sitemap.xml', 'utf8');
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? '');
    expect(locs).toEqual([`${siteConfig.siteUrl}/`]);
  });

  it('home page is still English with the brand title', () => {
    const html = readFileSync('dist/index.html', 'utf8');
    expect(html).toContain('<html lang="en"');
    expect(html).toContain('<title>amamus iocum</title>');
  });
});
