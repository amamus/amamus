#!/usr/bin/env node
/**
 * smoke-production.mjs — post-deployment smoke test for the live site.
 *
 * Created after the 2026-12-31 incident (production rendered with zero CSS
 * because asset URLs still pointed at the old /amamus/ base). HTTP 200 on the
 * HTML alone is NOT sufficient evidence of a working site, so this script
 * verifies, against the live origin:
 *   - the HTML contains no references to the old project URL or base path;
 *   - canonical / Open Graph URLs point at the production origin;
 *   - every referenced stylesheet, script, font and icon actually loads with
 *     HTTP 200 AND an appropriate MIME type (not just any 200);
 *   - the legal pages, sitemap and robots.txt are reachable and consistent.
 *
 * Bounded retries accommodate GitHub Pages deployment propagation: the whole
 * check suite is retried up to SMOKE_ATTEMPTS times (default 10) with
 * SMOKE_DELAY_MS between attempts (default 15000 ms). Exit 0 only when every
 * check passes; exit 1 with the collected problems otherwise.
 *
 * Usage:
 *   node scripts/smoke-production.mjs
 *   SMOKE_BASE_URL=https://staging.example.com node scripts/smoke-production.mjs
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Production origin comes from the single source of truth (same regex-read
// pattern as tests/scripts/check-links.mjs), overridable via env for staging.
const siteConfigSrc = readFileSync(join(ROOT, 'src/config/site.config.ts'), 'utf8');
const CONFIG_ORIGIN = (siteConfigSrc.match(/siteUrl:\s*'([^']+)'/)?.[1] ?? 'https://amamus.net').replace(/\/$/, '');
// ORIGIN is where we FETCH from (production, or a staging/local override).
// CONFIG_ORIGIN is what the deployed URLs must reference — the invariant that
// caught the 2026-12-31 incident (deployment origin drifted from config).
const ORIGIN = (process.env.SMOKE_BASE_URL ?? CONFIG_ORIGIN).replace(/\/$/, '');

const ATTEMPTS = Number(process.env.SMOKE_ATTEMPTS ?? 10);
const DELAY_MS = Number(process.env.SMOKE_DELAY_MS ?? 15_000);

const MIME_BY_EXT = [
  ['.css', ['text/css']],
  ['.js', ['text/javascript', 'application/javascript']],
  ['.mjs', ['text/javascript', 'application/javascript']],
  ['.woff2', ['font/woff2']],
  ['.woff', ['font/woff']],
  ['.svg', ['image/svg+xml']],
  ['.png', ['image/png']],
];

function expectedMime(url) {
  const path = url.split('?')[0];
  for (const [ext, mimes] of MIME_BY_EXT) {
    if (path.endsWith(ext)) return mimes;
  }
  return null; // unknown extension: only status is checked
}

async function fetchOk(url) {
  const res = await fetch(url, { redirect: 'follow' });
  const body = await res.text();
  return { status: res.status, contentType: res.headers.get('content-type') ?? '', body };
}

/** One full pass of all checks. Returns a list of problems (empty = pass). */
async function checkOnce() {
  const problems = [];

  // 1. Home page reachable and HTML.
  let home;
  try {
    home = await fetchOk(`${ORIGIN}/`);
  } catch (err) {
    return [`GET ${ORIGIN}/ failed: ${err.message}`];
  }
  if (home.status !== 200) problems.push(`GET / -> ${home.status} (expected 200)`);
  if (!home.contentType.startsWith('text/html')) problems.push(`GET / content-type ${home.contentType} (expected text/html)`);

  const html = home.body;

  // 2. No stale project-URL references anywhere in the HTML.
  if (html.includes('/amamus/')) problems.push('HTML contains /amamus/ references (old base path)');
  if (html.includes('amamus.github.io')) problems.push('HTML contains amamus.github.io references (old origin)');

  // 3. Canonical and Open Graph point at the configured production origin.
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? '';
  if (!canonical.startsWith(`${CONFIG_ORIGIN}/`)) problems.push(`canonical ${canonical || '(missing)'} does not start with ${CONFIG_ORIGIN}/`);
  const ogUrl = html.match(/property="og:url" content="([^"]+)"/)?.[1] ?? '';
  if (!ogUrl.startsWith(`${CONFIG_ORIGIN}/`)) problems.push(`og:url ${ogUrl || '(missing)'} does not start with ${CONFIG_ORIGIN}/`);

  // 4. Every referenced asset loads with 200 + appropriate MIME.
  const assetRefs = [
    ...[...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/<link rel="preload"[^>]+href="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/<link rel="icon"[^>]+href="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/<link rel="apple-touch-icon"[^>]+href="([^"]+)"/g)].map((m) => m[1]),
  ].filter(Boolean);

  const stylesheets = assetRefs.filter((r) => r.endsWith('.css'));
  const scripts = assetRefs.filter((r) => r.endsWith('.js') || r.endsWith('.mjs'));
  const fonts = assetRefs.filter((r) => r.endsWith('.woff2') || r.endsWith('.woff'));
  if (stylesheets.length === 0) problems.push('no stylesheet references found in HTML');
  if (scripts.length === 0) problems.push('no script references found in HTML');
  if (fonts.length === 0) problems.push('no font preload references found in HTML');

  for (const ref of [...new Set(assetRefs)]) {
    const url = ref.startsWith('http') ? ref : `${ORIGIN}${ref.startsWith('/') ? '' : '/'}${ref}`;
    let res;
    try {
      res = await fetchOk(url);
    } catch (err) {
      problems.push(`GET ${url} failed: ${err.message}`);
      continue;
    }
    if (res.status !== 200) {
      problems.push(`GET ${url} -> ${res.status} (expected 200)`);
      continue;
    }
    const mimes = expectedMime(url);
    if (mimes && !mimes.some((m) => res.contentType.startsWith(m))) {
      problems.push(`GET ${url} content-type ${res.contentType} (expected one of: ${mimes.join(', ')})`);
    }
  }

  // 5. Legal pages, sitemap, robots.
  for (const path of ['/impressum/', '/datenschutz/']) {
    try {
      const res = await fetchOk(`${ORIGIN}${path}`);
      if (res.status !== 200) problems.push(`GET ${path} -> ${res.status} (expected 200)`);
      else if (!res.contentType.startsWith('text/html')) problems.push(`GET ${path} content-type ${res.contentType}`);
    } catch (err) {
      problems.push(`GET ${path} failed: ${err.message}`);
    }
  }

  try {
    const sitemap = await fetchOk(`${ORIGIN}/sitemap.xml`);
    if (sitemap.status !== 200) problems.push(`GET /sitemap.xml -> ${sitemap.status}`);
    else {
      const locs = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? '');
      if (locs.length === 0) problems.push('sitemap.xml contains no <loc> URLs');
      for (const loc of locs) {
        if (!loc.startsWith(`${CONFIG_ORIGIN}/`)) problems.push(`sitemap loc ${loc} does not start with ${CONFIG_ORIGIN}/`);
      }
    }
  } catch (err) {
    problems.push(`GET /sitemap.xml failed: ${err.message}`);
  }

  try {
    const robots = await fetchOk(`${ORIGIN}/robots.txt`);
    if (robots.status !== 200) problems.push(`GET /robots.txt -> ${robots.status}`);
    else if (!robots.body.includes(`Sitemap: ${CONFIG_ORIGIN}/sitemap.xml`)) {
      problems.push(`robots.txt Sitemap line does not reference ${CONFIG_ORIGIN}/sitemap.xml`);
    }
  } catch (err) {
    problems.push(`GET /robots.txt failed: ${err.message}`);
  }

  return problems;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

console.log(`smoke-production: checking ${ORIGIN} (up to ${ATTEMPTS} attempts, ${DELAY_MS} ms apart)`);
let lastProblems = [];
for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
  process.stdout.write(`smoke-production: attempt ${attempt}/${ATTEMPTS} ... `);
  try {
    lastProblems = await checkOnce();
  } catch (err) {
    lastProblems = [`unexpected error: ${err.message}`];
  }
  if (lastProblems.length === 0) {
    console.log('OK');
    console.log(`smoke-production: PASS — ${ORIGIN} serves HTML, CSS, JS, fonts and icons correctly`);
    process.exit(0);
  }
  console.log(`${lastProblems.length} problem(s)`);
  if (attempt < ATTEMPTS) await sleep(DELAY_MS);
}

console.error(`\nsmoke-production: FAILED after ${ATTEMPTS} attempts — problems on the last attempt:`);
for (const p of lastProblems) console.error(`  - ${p}`);
process.exit(1);
