# Security review — 2026-12-30

Method: Cloudflare `security-audit` skill (`~/.hermes/skills/security/security-audit`, cloned from `cloudflare/security-audit-skill`) plus the repo's own RLS smoke checks (`scripts/check-rls.mjs`).

## Fixed findings

1. **Auth redirect allowlist too broad (high)**
   - `uri_allow_list` included `https://*.vercel.app/**` and the stale `asdaa-5fy.pages.dev` wildcard.
   - Any attacker-controlled `*.vercel.app` deployment could be used as a magic-link `redirect_to`, risking session-token capture.
   - Fixed: removed `https://*.vercel.app/**` and all `asdaa-5fy` entries; kept exact Vercel fallback, `https://asdaa-books.pages.dev/**`, its own subdomain wildcard, and local dev origins. `site_url` is `https://asdaa-books.pages.dev`.

2. **Deployment workflow exposed server secrets to dependency installs (medium)**
   - `deploy-cloudflare.yml` sourced `audiobooks-supabase.env` (includes service-role key) and `audiobooks-webpush.env` (includes VAPID private key) before `npm ci`/build, exporting them to npm lifecycle scripts.
   - Fixed: `npm ci` runs in a separate step without secrets; build reads only public values (`VITE_*`) directly from files into `.env`; service-role/private keys are never in the build step environment; checkout uses `persist-credentials: false`; CI workflow has `permissions: contents: read`.

3. **GitHub runner credential files were group/world-readable (medium)**
   - `~/actions-runner/.credentials` and `.runner` were mode 664.
   - Fixed: chmod 600. Runner workspace has no persisted checkout credentials after the workflow change.

4. **Service worker open redirect from push payload (low)**
   - `notificationclick` navigated to any `data.url`.
   - Fixed: only relative same-origin paths (`/...`, not `//...`) are allowed; otherwise `/`.

5. **Missing baseline security headers (hardening)**
   - Added `public/_headers` for Cloudflare Pages: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS, and immutable caching for hashed assets.

## Verified clean

- Supabase RLS checks: **19/19 pass**, including new `notification_preferences`, `notification_log`, `push_subscriptions` tables (anonymous read/write blocked; published catalogue only).
- No service-role/private keys in `src/`, `public/`, or tracked files; client uses anon key only.
- Server secret files and Cloudflare Wrangler config are mode 600 and outside git.
- No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` in `src/`/`public/`.
- Auth `next` parameters reject protocol-relative redirects and are origin-relative.

## Residual items (needs owner/ops)

- Umami dashboard is reachable via a Cloudflare Quick Tunnel with password only; prefer a named tunnel behind Cloudflare Access or restrict access.
- No Content-Security-Policy yet (inline styles and the Umami tracker need careful allowlisting); consider CSP report-only first.
- Self-hosted GitHub runner holds a Cloudflare OAuth token with `pages:write`; keep the server account locked down and rotate the token if the runner is ever compromised.
- Supabase Auth rate limits/OTP settings are dashboard-side and were not changed by this review.
