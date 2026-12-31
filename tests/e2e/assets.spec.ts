import { test, expect } from '@playwright/test';
import { siteConfig } from '../../src/config/site.config';
import { withBase } from '../../src/utils/paths';

/**
 * Asset-loading regression spec (incident 2026-12-31: production rendered with
 * zero CSS because asset URLs still pointed at the old /amamus/ base).
 *
 * Verifies per route that:
 *   - no subresource request fails and no response has status >= 400
 *     (the browser-default /favicon.ico probe is ignored — it is not a site
 *     reference; the site declares its icons via <link rel="icon">);
 *   - CSS is not just present but APPLIED (stylesheets with readable rules,
 *     computed body font is Inter, footer background is brand navy);
 *   - the self-hosted variable fonts are actually loaded (document.fonts);
 *   - no uncaught page errors (JS executes cleanly).
 *
 * Routes derive from the site config base, so the same spec runs against the
 * local preview and — with E2E_ROUTES + a baseURL override — against a live
 * deployment (used for the pre-fix red proof and post-deploy verification).
 */
const ROUTES = process.env.E2E_ROUTES
  ? process.env.E2E_ROUTES.split(',').map((r) => r.trim())
  : ['/', '/impressum/', '/datenschutz/'].map((p) => withBase(p));

for (const route of ROUTES) {
  test(`assets load and apply on ${route}`, async ({ page }) => {
    const failedRequests: string[] = [];
    const badResponses: string[] = [];
    const pageErrors: string[] = [];
    page.on('requestfailed', (r) => failedRequests.push(`${r.url()} (${r.failure()?.errorText ?? 'failed'})`));
    page.on('response', (r) => {
      if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) {
        badResponses.push(`${r.status()} ${r.url()}`);
      }
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    const response = await page.goto(route);
    expect(response?.status(), `GET ${route}`).toBe(200);

    expect(failedRequests, 'failed subresource requests').toEqual([]);
    expect(badResponses, 'responses with status >= 400').toEqual([]);
    expect(pageErrors, 'uncaught page errors').toEqual([]);

    // CSS present AND applied.
    const sheets = await page.evaluate(() => {
      let rules = 0;
      const list = [...document.styleSheets];
      for (const s of list) {
        try {
          rules += s.cssRules.length;
        } catch {
          /* cross-origin sheets would throw; all ours are same-origin */
        }
      }
      return { count: list.length, rules };
    });
    expect(sheets.count, 'document.styleSheets length').toBeGreaterThan(0);
    expect(sheets.rules, 'total CSS rules').toBeGreaterThan(0);

    const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(bodyFont).toContain('Inter');

    const footerBg = await page.evaluate(() => {
      const el = document.querySelector('.site-footer');
      return el ? getComputedStyle(el).backgroundColor : null;
    });
    expect(footerBg, 'footer background (brand navy #0A2463)').toBe('rgb(10, 36, 99)');

    // Self-hosted fonts actually loaded.
    await page.evaluate(() => document.fonts.ready);
    const fonts = await page.evaluate(() => ({
      inter: document.fonts.check('16px "Inter Variable"'),
      nunito: document.fonts.check('16px "Nunito Sans Variable"'),
    }));
    expect(fonts.inter, 'Inter Variable loaded').toBe(true);
    expect(fonts.nunito, 'Nunito Sans Variable loaded').toBe(true);
  });
}

test('site config used by this spec points at the production origin and root base', () => {
  expect(siteConfig.siteUrl).toBe('https://amamus.net');
  expect(siteConfig.base).toBe('/');
});
