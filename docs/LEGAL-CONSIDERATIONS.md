# Legal considerations — reported to the repository owner

**Status:** assessment recorded 2026-12-31 alongside the removal of the Impressum/Datenschutzerklärung infrastructure. **This document is not legal advice and asserts no exemption.** It lists potential remaining obligations so the owner can obtain qualified legal advice where needed. Nothing here invents personal details.

**Owner decisions (2026-12-31):**
1. Privacy information (GDPR): owner reviewed and accepted the current state — no user-facing privacy notice will be retained. Decision recorded; the technical privacy architecture remains fully intact.
2. Impressum (DDG §5): owner chose to merge the legal-page removal (PR #3) rather than adjust homepage copy at this time. The homepage-copy watch item below remains open for future review.
3. Public git history: owner authorized a history scrub (content strings + author/committer identity) with force-push. Execution is tracked in the delivery PR; GitHub-side remnants (PR body/comments, possible server-side object retention) are listed below.

## Context

amamus iocum is operated as a **private, non-commercial initiative** presenting personal interests, ideas and projects — not an incorporated company or commercial service provider. On that basis the corporate legal-page infrastructure (Impressum, Datenschutzerklärung, publication blockers) was removed from the site on 2026-12-31.

## Potential remaining obligations

### 1. Privacy information (GDPR)

The site is **publicly accessible** and involves two processing activities:

- **Hosting logs**: GitHub Pages processes connection data (e.g., IP address, access time) to deliver the site (see [PRIVACY.md](PRIVACY.md) hosting note).
- **Contact email**: `postmaster@amamus.net` is published as a `mailto:` link; inquiries arrive as ordinary email and constitute personal-data processing.

Under the GDPR, the "purely personal or household activity" exemption (Art. 2(2)(c)) is generally **not** considered to cover publicly accessible websites. Transparency obligations (Art. 13) may therefore still apply even for a non-commercial private site. Removing the user-facing privacy notice may leave a disclosure gap. **Recommendation:** obtain qualified legal advice on whether a minimal privacy information page should be retained or re-added.

### 2. Impressum obligation (Germany: DDG, successor of the TMG since May 2024)

§ 5 DDG requires provider identification for **geschäftsmäßige** (commercial) digital services; purely private offerings are generally exempt. Whether an activity is "commercial" depends on the actual offering, not on the owner's intent alone. **Watch item:** the homepage copy still describes activities such as "Digital Products & Services", "Investments" and an "independent venture", and publishes a contact email. If any activity is or becomes commercial — even occasionally or as a side project — an Impressum obligation can arise. **Recommendation:** review the homepage wording against the actual activities (owner decision; copy was intentionally not rewritten unilaterally) and obtain legal advice if any activity generates or is intended to generate revenue.

### 3. Public git history

This repository is **public**. The owner's name and postal address were committed in the git history (PR #1, November 2026) when the Impressum draft contained them. Removing the data from the current tree does **not** remove it from history. If the owner wants that data retracted, a history rewrite (force-push, with the usual consequences for any clones/forks) would be required — that is an owner decision and was not performed.

### 4. What was deliberately preserved

Technical privacy and security protections were **not** weakened: strict CSP, self-hosted fonts, no analytics/trackers/cookies, same-origin resource loading, accessibility protections, and the secure static hosting configuration all remain in place and are covered by automated tests.
