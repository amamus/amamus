# Deployment — GitHub Pages

The **amamus iocum** website is a fully static Astro build (`output: 'static'`, output directory `dist/`) published on **GitHub Pages via GitHub Actions**. There is no server to maintain: pushing to `main` builds and deploys the site.

- Published URL: **<https://amamus.net/>** (custom domain, served from the domain root; the old project URL `https://amamus.github.io/amamus/` redirects there)
- Workflow: [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml)
- CI on pull requests: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)

## One-time setup: enable Pages with the Actions source — ✅ DONE 2026-11-22

GitHub Pages must be configured to build from **GitHub Actions** (not from a branch). This one-time step requires **repository admin** rights and was completed by the repository owner on 2026-11-22 (verified via API: `GET repos/amamus/amamus/pages` → `build_type: "workflow"`). If it is ever needed again:

1. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
2. Equivalent CLI command an admin (with a write-capable token) can run:

   ```bash
   gh api -X PUT repos/amamus/amamus/pages -f build_type=workflow
   ```

   Note: the token available in the development environment for this project is **pull-only**; with it, the command above returns `404` ("Must have admin rights to Repository"). That is expected — an admin must perform this step once, either via the Settings UI or with a write-capable token. (Already done for amamus/amamus.)

No `gh-pages` branch or `GITHUB_TOKEN` secret setup is needed: the workflow uses the automatic `GITHUB_TOKEN` with least-privilege permissions (`contents: read`, `pages: write`, `id-token: write`).

## What triggers a deploy

`.github/workflows/deploy-pages.yml` runs on:

- **push to `main`** touching any of: `src/**`, `public/**`, `scripts/**`, `docs/brand/**`, `astro.config.mjs`, `package.json`, `package-lock.json`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `tests/**`, `.github/workflows/deploy-pages.yml`
- **manual `workflow_dispatch`** (Actions tab → "Deploy to GitHub Pages" → "Run workflow")

The workflow's `build` job (ubuntu-latest, Node 26) runs `npm ci` → `npm run check` → `npm run lint` → `npm run build` → `npm test` (build first, so the build-output tests run), then `actions/configure-pages@v5` and `actions/upload-pages-artifact@v3` with `path: ./dist`. The `deploy` job then publishes the artifact with `actions/deploy-pages@v4` into the `github-pages` environment. Finally the `smoke` job runs `scripts/smoke-production.mjs` against the live origin: it verifies that referenced CSS/JS/font/icon assets load with HTTP 200 **and appropriate MIME types**, that canonical/OG/sitemap/robots URLs match the configured origin, and that no stale project-URL references remain (bounded retries accommodate Pages propagation). A red smoke job means the deployment is broken even if the HTML returns 200 — see the 2026-12-31 incident note below. Watch the **Actions** tab for progress.

Pull requests and pushes to non-`main` branches run `.github/workflows/ci.yml` instead: `npm run check`, `npm run lint`, `npm run lint:workflows`, `npm run build`, `npm test`, `npm run check:links`, then an e2e job (`npx playwright install --with-deps chromium`, `npm run test:e2e`, `npm run audit:a11y`). CI never deploys.

## URL and base path (single source of truth)

- `siteUrl` = `https://amamus.net`, `base` = `/` in [`src/config/site.config.ts`](../src/config/site.config.ts) — the **single source of truth**. [`astro.config.mjs`](../astro.config.mjs) **imports** this file for `site`/`base` (a unit test, `tests/unit/configSync.test.ts`, fails if the build config ever hardcodes them again), every internal URL derives via `src/utils/paths.ts` (`withBase`/`absoluteUrl`), and `robots.txt`/`sitemap.xml` are generated endpoints that read the same values.
- Result: the site is served at **<https://amamus.net/>** from the domain root. `public/CNAME` (containing `amamus.net`) is copied into `dist/` so the custom domain stays pinned in every deployed artifact.
- **Incident 2026-12-31 (root cause of the no-CSS outage):** the site was previously built with `site: 'https://amamus.github.io'` + `base: '/amamus/'` as duplicated literals. When the custom domain was attached, Pages served the artifact from the domain root while the HTML still referenced `/amamus/…` asset paths, which 404'd — zero CSS/JS/fonts. The fix migrated the config to the SSOT above and added regression tests (`tests/build/domainMigration.test.ts`, `tests/e2e/assets.spec.ts`) plus the post-deploy smoke job so this class of drift fails CI instead of production. Historical documents under `docs/superpowers/` and `docs/verification/` are dated snapshots of the project-URL era and intentionally unchanged.
- To roll back, re-run the `deploy` job of a previous successful workflow run in the Actions tab, or revert the commit on `main` and push.

## Custom domain (active: amamus.net)

The custom domain is **already configured and live** (2026-11-22): DNS points at GitHub Pages, **Settings → Pages → Custom domain** is set to `amamus.net`, HTTPS is enforced, and `public/CNAME` pins the domain in the artifact. The procedure below is kept for reference or a future domain change:

1. **DNS**: at your DNS provider, point the domain at GitHub Pages. For an apex domain (`example.com`) use ALIAS/ANAME if supported, otherwise the A records `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`. For a subdomain (`www.example.com`) add a CNAME record pointing to `amamus.github.io`.
2. **Repo setting**: **Settings → Pages → Custom domain** — enter the domain and save. GitHub verifies DNS and provisions a TLS certificate automatically. Keep `public/CNAME` in sync with the domain (Astro copies `public/` into `dist/`).
3. **Config**: set `siteUrl` in `src/config/site.config.ts` to `https://<your-domain>` and — if the site is served from the domain root — set `base` to `'/'`. `astro.config.mjs` imports the same file, so no second edit is needed; all canonical/OG/sitemap/robots URLs follow automatically.
4. **Push to `main`** — the workflow rebuilds, redeploys, and the smoke job verifies the live result. Enable **Enforce HTTPS** in Settings → Pages once the certificate is active.

## GitHub Pages limits and constraints (relevant to this site)

- **No custom HTTP headers.** GitHub Pages cannot set response headers, so security headers cannot be delivered that way. The site therefore ships its Content Security Policy as a `<meta http-equiv="Content-Security-Policy">` tag (see `src/utils/seo.ts`); all CSS is external and all scripts are bundled, which keeps the CSP strict without `'unsafe-inline'`.
- **HTTPS:** TLS is provisioned automatically, also for custom domains; enable the **Enforce HTTPS** toggle in Settings → Pages to redirect plain HTTP to HTTPS (see the custom-domain step above).
- **Soft limits:** ~100 GB bandwidth per month, **10 builds per hour**, and a **1 GB site size limit**. This site is a few hundred KB, so these are not a practical concern; the 10 builds/hour cap matters only if you push very frequently.
- Pages serves whatever is in the deployed artifact (`dist/`) as-is, and page URLs are case-sensitive.
