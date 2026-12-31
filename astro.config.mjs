// @ts-check
import { defineConfig } from 'astro/config';
import { siteConfig } from './src/config/site.config.ts';

// site/base derive from the single source of truth (src/config/site.config.ts)
// so the build output can never drift from the canonical origin again.
export default defineConfig({
  site: siteConfig.siteUrl,
  base: siteConfig.base,
  output: 'static',
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } }, // never inline assets as data URLs
});
