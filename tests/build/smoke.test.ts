import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { siteConfig } from '../../src/config/site.config';

// Build-output tests are skipped on fresh clones (no dist/) so plain
// `npm test` passes; run `npm run test:build` to build first, then test.
const distReady = existsSync('dist/index.html');

describe.skipIf(!distReady)('smoke build output', () => {
  it('dist/index.html exists and contains the brand name', () => {
    expect(existsSync('dist/index.html')).toBe(true);
    expect(readFileSync('dist/index.html', 'utf8')).toContain('amamus iocum');
  });
  it('asset URLs are prefixed with the configured base and built assets live under _astro/', () => {
    const html = readFileSync('dist/index.html', 'utf8');
    // any src/href to local assets must start with the configured base
    const localRefs = [...html.matchAll(/(?:src|href)="(\/(?!\/)[^"]*)"/g)].map((m) => m[1] ?? '');
    expect(localRefs.length).toBeGreaterThan(0);
    for (const ref of localRefs) expect(ref.startsWith(siteConfig.base)).toBe(true);
    // meaningful at base '/': built CSS/JS/font assets are referenced from
    // the root-level _astro/ directory (the 2026-12-31 incident had them
    // under a stale /amamus/ prefix that 404'd in production)
    const builtAssetRefs = localRefs.filter((ref) => ref.includes('/_astro/'));
    expect(builtAssetRefs.length).toBeGreaterThan(0);
    for (const ref of builtAssetRefs) expect(ref.startsWith(`${siteConfig.base}_astro/`)).toBe(true);
  });
});
