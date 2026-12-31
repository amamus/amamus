## Summary

Fixes the production incident where **https://amamus.net rendered without CSS** after the migration from the GitHub Pages project URL to the custom domain. Root cause (verified with curl against the live site): the build still emitted project-URL references — HTML linked `/amamus/_astro/index.DGvNRC31.css` (→ **404**) while the artifact serves `/_astro/index.DGvNRC31.css` (→ **200 text/css**); same for fonts, favicons, JS, and `/amamus/impressum/` (→ 404 vs `/impressum/` → 200). Canonicals/OG/sitemap/robots still pointed at `https://amamus.github.io/amamus/`.

The underlying defect was **config drift**: `site`/`base` existed as duplicated literals in `astro.config.mjs` and `src/config/site.config.ts`, and nothing verified the build output against the deployed reality.

## Changes

- **Single source of truth**: `src/config/site.config.ts` (`siteUrl: 'https://amamus.net'`, `base: '/'`) is now **imported by `astro.config.mjs`** (spike-verified: build, `astro check`, eslint all pass) instead of duplicating literals. Guarded by new `tests/unit/configSync.test.ts`.
- **`public/CNAME`** (`amamus.net`) pins the custom domain in every deployed artifact.
- **`robots.txt` is now a generated endpoint** (`src/pages/robots.txt.ts`, like `sitemap.xml.ts`) so its Sitemap URL derives from the SSOT; static `public/robots.txt` deleted.
- **All test infrastructure derives from the config**: `playwright.config.ts` webServer URL, every e2e spec route (via `withBase`), `lighthouse.mjs`/`check-links.mjs` (regex-read pattern), build/unit test expectations. Alternative-base unit test cases preserved (with `example.com` fixtures).
- **Docs**: README + `docs/DEPLOYMENT.md` updated (URLs, SSOT, incident note, smoke job). Historical `docs/superpowers/*` and `docs/verification/*` snapshots intentionally unchanged.

## Regression tests (all verified RED before the fix)

- **`tests/build/domainMigration.test.ts`** — 5/5 failed on the pre-fix build: dist contained `/amamus/` refs (including *inside* the built CSS), `amamus.github.io` canonicals, unresolvable asset refs, missing CNAME. Now 5/5 green. Asserts: no `/amamus/`/`amamus.github.io` anywhere in dist; every local href/src resolves to a real file; canonical/OG/microdata/sitemap/robots all reference `https://amamus.net`; CNAME shipped.
- **`tests/e2e/assets.spec.ts`** — failed 4 tests against the **live broken production site** (failed subresource requests = the 404ing `/amamus/_astro/…` assets). Now green locally. Asserts per route: zero failed/≥400 requests, CSS actually **applied** (computed body font Inter, footer background `rgb(10, 36, 99)`), self-hosted fonts loaded (`document.fonts.check`), no page errors.
- **`scripts/smoke-production.mjs`** + `npm run smoke:production` + new **`smoke` job in `deploy-pages.yml`** (needs `deploy`, `contents: read`): post-deployment verification against the live origin with bounded retries (10 × 15 s) — asset 200 **and MIME type** checks (HTTP 200 alone is not sufficient), canonical/OG/sitemap/robots origin consistency, no stale project-URL refs. Controls: **PASS** (exit 0) on the fixed local build; **FAIL** (exit 1, 17 problems) on the currently broken live production.

## Verification (full gate, real outputs, 2026-12-31)

| Gate | Result |
|---|---|
| `npm ci` | clean |
| `npm run check` | 0 errors, 0 warnings (13 pre-existing hints) |
| `npm run lint` / `lint:workflows` | clean / ✓✓ |
| `npm run build` | 4 pages, assets at `/_astro/…`, canonical `https://amamus.net/` |
| `npm test` | **82/82** (12 files) |
| `npm run check:links` | OK |
| `npm run test:e2e` | **90/90** (3 viewports, incl. new assets spec) |
| `npm run audit:a11y` | 12/12, axe WCAG 2.2 AA **0 violations** |
| `npm run audit:lighthouse` | **100/100/96/100** on `/`, `/impressum/`, `/datenschutz/` (targets 95/100/95/95) |

Browser verification at 1440/834/390 (screenshots in `docs/verification/screenshots/`): the original visual design is fully intact at the root-path deployment. Independent whole-diff review: 0 Critical, 1 Important + 8 Minor — all addressed in the fix-wave commit (README quickstart URL, non-vacuous `_astro/` assertions, stale comments, larger smoke retry budget); remaining minors accepted with reasons in the review file.

## Remaining steps (repository administrator)

1. **Merge this PR** — requires a write-capable account (the dev token is pull-only; `gh pr merge` is denied from the dev environment). CI on the branch is green.
2. On merge, `deploy-pages.yml` runs automatically: build → deploy → **smoke**. Watch the smoke job — it must be green.
3. DNS and HTTPS are already configured (verified via API: `cname: amamus.net`, `https_enforced: true`, `build_type: workflow`); no further DNS changes needed. After the deploy, the old project URL keeps redirecting to `https://amamus.net/`.
4. After the smoke job passes, independently re-verify the live site (e.g. `npm run smoke:production` and the assets e2e spec against `https://amamus.net`) before declaring the incident resolved.

Unrelated, pre-existing and unchanged: the legal publication blockers (6 null Impressum fields, 2 Datenschutzerklärung TEMPLATE sections) documented in `docs/LEGAL-BLOCKERS.md`.
