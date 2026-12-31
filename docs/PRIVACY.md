# Privacy — technical facts of this site

This document describes the **technical** privacy architecture of the website. It is engineering documentation, not a legal privacy notice. Statutory considerations around privacy information are tracked separately in [LEGAL-CONSIDERATIONS.md](LEGAL-CONSIDERATIONS.md).

## What the site technically does

- **No analytics, no trackers, no cookies, no advertising, no contact forms.** Nothing on the site measures reach, builds usage profiles, or loads anything from third parties.
- **No external requests.** `tests/e2e/noExternalRequests.spec.ts` loads every route (`/`, `/404.html`) in a real browser and fails if any request goes to a host other than the site itself. Evidence from the latest runs is committed under [`verification/`](verification/README.md).
- **Self-hosted fonts.** The typefaces (Inter Variable, Nunito Sans Variable) ship with the site via the `@fontsource-variable/*` packages and are served from the site itself (`font-src 'self'`, preloaded as woff2). No Google Fonts or other font CDN is used.
- **Strict Content Security Policy.** GitHub Pages cannot set HTTP response headers, so the CSP is delivered as a `<meta http-equiv="Content-Security-Policy">` tag in every page (`src/layouts/BaseLayout.astro`, policy in `src/utils/seo.ts`):

  ```
  default-src 'self'; img-src 'self' data:; font-src 'self'; script-src 'self';
  style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self';
  frame-ancestors 'none'
  ```

  No `'unsafe-inline'`, no external origins, no framing. The build never inlines stylesheets or assets (`astro.config.mjs`) so the policy holds. No structured-data script is emitted (a JSON-LD `<script>` would conflict with this CSP).
- **Same-origin resource loading.** All CSS, JavaScript, fonts and images are served from the site's own origin; `tests/build/domainMigration.test.ts` and `tests/scripts/check-links.mjs` fail the build if any reference points elsewhere.

## Hosting note

The site is hosted on **GitHub Pages** (provider: GitHub, Inc.). When pages are delivered, the hosting provider processes technically necessary connection data (e.g., IP address, time of access) in its server logs to serve the website. For how GitHub handles data, see the [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-privacy-statement). Whether and how this must be disclosed to visitors is a legal question — see [LEGAL-CONSIDERATIONS.md](LEGAL-CONSIDERATIONS.md).

## Contact

The site publishes a contact email address (`postmaster@amamus.net`, configured in `src/config/site.config.ts`) as a `mailto:` link. There is no form and no server-side processing on this site; inquiries arrive as ordinary email at the provider of that mailbox. How such correspondence must be handled and disclosed is a legal question — see [LEGAL-CONSIDERATIONS.md](LEGAL-CONSIDERATIONS.md).
