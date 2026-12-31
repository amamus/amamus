## Summary

Removes the obsolete corporate legal-page infrastructure (Impressum, Datenschutzerklärung, publication blockers, legal flags, legal components/utilities) **at the source**, because amamus iocum is a **private, non-commercial initiative** presenting personal interests, ideas and projects — not an incorporated company or commercial service provider. The site is now a single home page plus a 404. All technical privacy/security protections are preserved unchanged.

## Removed (deleted, not hidden)

- `src/pages/impressum.astro`, `src/pages/datenschutz.astro`
- `src/content/legal/` (both Markdown files) and `src/content.config.ts` (the legal content collection — no other collection existed)
- `src/components/LegalBlocker.astro`, `src/utils/legal.ts`
- `tests/unit/legal.test.ts`, `tests/unit/legalContent.test.ts`, `docs/LEGAL-BLOCKERS.md`

## Cleaned up

- **Config**: `legal.impressumPublished`/`privacyPublished` flags removed from `site.config.ts` (interface + value).
- **i18n**: German dictionary (existed only for the legal pages) and legal footer keys removed; `Lang = 'en'`.
- **BaseLayout**: `lang` prop removed (static `lang="en"`); **schema.org Organization microdata block removed** — a private initiative is not an Organization, and JSON-LD would conflict with the strict CSP anyway. No structured data is emitted now (documented in `src/utils/seo.ts`).
- **Footer**: legal links removed; anchor nav + copyright remain — no empty containers.
- **Sitemap**: lists only `/`. **Styles**: unused `.visually-hidden` utility removed.
- **Tests/infra**: all suites updated to the 2-page structure (unit fixtures neutralized, e2e routes `/` + `/404.html`, Lighthouse home-only, smoke script without legal-page checks).
- **Docs**: README repositioned (private non-commercial initiative); `PRIVACY.md` rewritten as technical documentation only; historical `docs/verification/` + `docs/superpowers/` artifacts preserved as historical records.

## Regression tests (verified RED before removal)

New `tests/build/siteStructure.test.ts` asserts **absence**: no legal pages in dist, no `PUBLICATION BLOCKER`/draft-banner/legal markers anywhere, no legal links, no Organization microdata, sitemap = exactly the home URL. Verified **RED pre-removal (5/6 failed)** → green after. Independent whole-diff review: **0 Critical, 0 Important, 4 Minor** — all four addressed in the final commit.

## Verification (full gate, real outputs, 2026-12-31)

| Gate | Result |
|---|---|
| `npm ci` | clean |
| `npm run check` | 0 errors, 0 warnings, 0 hints |
| `npm run lint` / `lint:workflows` | clean / ✓✓ |
| `npm run build` | **2 pages** (home + 404) |
| `npm test` | **57/57** (11 files) |
| `npm run check:links` | OK (2 canonical refs allowlisted — microdata confirmed gone) |
| `npm run test:e2e` | **63/63** (3 viewports) |
| `npm run audit:a11y` | 6/6, axe WCAG 2.2 AA **0 violations** (`/` + `/404.html` × 3 viewports) |
| `npm run audit:lighthouse` | home **100/100/96/100** (targets 95/100/95/95) |

Browser verification at 1440/834/390 (screenshots in `docs/verification/screenshots/`): visual identity fully preserved; footer shows logo + anchor nav + copyright with **no legal links and no empty containers**; contact mailto intact. Technical privacy/security untouched: CSP byte-identical, self-hosted fonts, zero external requests (asserted by e2e), no cookies/analytics.

## ⚠️ Unresolved legal considerations — reported to the owner (see `docs/LEGAL-CONSIDERATIONS.md`)

This PR removes the legal notices as requested, but **does not assert that private ownership establishes a legal exemption**. Potential remaining obligations:

1. **Privacy information (GDPR)**: the site is publicly accessible and involves hosting logs (GitHub Pages processes IPs) plus a published contact email. The household exemption (Art. 2(2)(c)) generally does not cover public websites; Art. 13 transparency obligations may still apply. Removing the user-facing privacy notice may leave a disclosure gap — qualified legal advice recommended on whether a minimal privacy notice should be retained.
2. **Impressum (DDG §5, TMG successor since May 2024)**: obligation attaches to *commercial* (geschäftsmäßige) offerings. The homepage copy still says "Digital Products & Services", "Investments", "independent venture" and publishes a contact email — if any activity is or becomes commercial, an Impressum obligation can arise. Copy was intentionally **not** rewritten unilaterally; this is an owner decision (suggestions in `docs/LEGAL-CONSIDERATIONS.md`).
3. **Public git history**: this repo is public and the owner's name/address were committed in PR #1. Removal from the tree does not erase history; a history rewrite (force-push) would be needed to retract it — owner decision, not performed.

## Remaining steps (administrator)

Merge requires a write-capable account (dev token is pull-only). On merge, `deploy-pages.yml` runs build → deploy → smoke automatically; the smoke job no longer checks legal pages. No DNS/hosting changes needed. **Do not merge without explicit authorization.**
