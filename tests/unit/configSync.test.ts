import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { siteConfig } from '../../src/config/site.config';

/**
 * Regression guard for the 2026-12-31 production incident: the build emitted
 * GitHub Pages project-URL asset paths because astro.config.mjs duplicated
 * site/base literals that drifted from the deployed reality. The build config
 * must derive site/base from the single source of truth instead.
 */
describe('astro.config.mjs derives site/base from src/config/site.config.ts', () => {
  const src = readFileSync('astro.config.mjs', 'utf8');

  it('imports the site config (single source of truth)', () => {
    expect(src).toMatch(/import\s*\{\s*siteConfig\s*\}\s*from\s*'\.\/src\/config\/site\.config(\.ts)?'/);
  });

  it('contains no hardcoded site/base literals', () => {
    expect(src).not.toMatch(/site:\s*['"]https?:/);
    expect(src).not.toMatch(/base:\s*['"]\//);
  });

  it('siteConfig points at the production origin and root base', () => {
    expect(siteConfig.siteUrl).toBe('https://amamus.net');
    expect(siteConfig.base).toBe('/');
  });
});
