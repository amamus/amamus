import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Custom-domain migration regression tests (incident 2026-12-31).
 *
 * The production site at https://amamus.net rendered without CSS because the
 * build still emitted GitHub Pages project-URL references (/amamus/… assets,
 * https://amamus.github.io/amamus/… canonicals) while the artifact is served
 * from the domain root. These tests fail on any build that reintroduces those
 * references or ships asset refs that do not resolve to real files.
 *
 * Build-output tests are skipped on fresh clones (no dist/) so plain
 * `npm test` passes; run `npm run test:build` to build first, then test.
 */
const distReady = existsSync('dist/index.html');
const DIST = 'dist';
const PRODUCTION_ORIGIN = 'https://amamus.net';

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

function collectHtml(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...collectHtml(full));
    else if (entry.endsWith('.html')) out.push(full);
  }
  return out.sort();
}

/** Map a root-relative URL path to a file inside dist/. Returns null if missing. */
function resolveInDist(urlPath: string): string | null {
  const clean = (urlPath.split('#')[0] ?? '').split('?')[0] ?? '';
  if (!clean.startsWith('/')) return null;
  const noTrail = clean.endsWith('/') ? clean.slice(0, -1) : clean;
  const candidates =
    noTrail === '' ? ['index.html'] : [`${noTrail}.html`, `${noTrail}/index.html`, noTrail.slice(1)];
  for (const c of candidates) {
    const full = join(DIST, c);
    if (existsSync(full) && statSync(full).isFile()) return full;
  }
  return null;
}

describe.skipIf(!distReady)('custom-domain migration (https://amamus.net, base /)', () => {
  it('contains no references to the old project URL or /amamus/ base anywhere in dist', () => {
    const offenders: string[] = [];
    for (const file of collectTextFiles(DIST)) {
      const content = readFileSync(file, 'utf8');
      if (content.includes('/amamus/')) offenders.push(`${file}: contains '/amamus/'`);
      if (content.includes('amamus.github.io')) offenders.push(`${file}: contains 'amamus.github.io'`);
    }
    expect(offenders).toEqual([]);
  });

  it('every local href/src in dist HTML resolves to an existing file in dist', () => {
    const missing: string[] = [];
    for (const file of collectHtml(DIST)) {
      const html = readFileSync(file, 'utf8');
      const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1] ?? '');
      for (const ref of refs) {
        const v = ref.trim();
        if (!v || v.startsWith('#') || /^(mailto:|tel:|data:|blob:|javascript:)/i.test(v)) continue;
        if (/^https?:\/\//i.test(v)) continue; // absolute URLs are checked separately below
        if (!v.startsWith('/')) continue; // relative refs are covered by check-links.mjs
        if (resolveInDist(v) === null) missing.push(`${file}: ${v}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('canonical, Open Graph and microdata URLs reference https://amamus.net', () => {
    const home = readFileSync('dist/index.html', 'utf8');
    expect(home).toContain(`<link rel="canonical" href="${PRODUCTION_ORIGIN}/"`);
    expect(home).toContain(`property="og:url" content="${PRODUCTION_ORIGIN}/"`);
    expect(home).toContain(`property="og:image" content="${PRODUCTION_ORIGIN}/og-image.png"`);
    expect(home).toContain(`name="twitter:image" content="${PRODUCTION_ORIGIN}/og-image.png"`);
    expect(home).toContain(`itemprop="url" href="${PRODUCTION_ORIGIN}/"`);
    expect(home).toContain(`itemprop="logo" href="${PRODUCTION_ORIGIN}/favicon.svg"`);

    const impressum = readFileSync('dist/impressum/index.html', 'utf8');
    expect(impressum).toContain(`<link rel="canonical" href="${PRODUCTION_ORIGIN}/impressum/"`);
    const datenschutz = readFileSync('dist/datenschutz/index.html', 'utf8');
    expect(datenschutz).toContain(`<link rel="canonical" href="${PRODUCTION_ORIGIN}/datenschutz/"`);
  });

  it('sitemap and robots.txt reference https://amamus.net', () => {
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? '');
    expect(locs.length).toBeGreaterThan(0);
    for (const loc of locs) expect(loc.startsWith(`${PRODUCTION_ORIGIN}/`)).toBe(true);

    const robots = readFileSync('dist/robots.txt', 'utf8');
    expect(robots).toContain(`Sitemap: ${PRODUCTION_ORIGIN}/sitemap.xml`);
  });

  it('ships the CNAME file pinning the custom domain in the deployed artifact', () => {
    expect(existsSync('dist/CNAME')).toBe(true);
    expect(readFileSync('dist/CNAME', 'utf8').trim()).toBe('amamus.net');
  });
});
