# E2E smoke

Runs Playwright (Chromium) + axe accessibility checks against a built preview.

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4179
# in another shell:
E2E_BASE=http://127.0.0.1:4179 npm run e2e
```

Environment:

- `E2E_BASE` — app URL (default `http://127.0.0.1:4179`)
- `E2E_CHROME` — Chromium/Chrome executable path (defaults to the Playwright cache under `~/.cache/ms-playwright`)
- `E2E_SUPABASE_URL`, `E2E_SUPABASE_SERVICE_ROLE_KEY` — optional; enables the authenticated magic-link + playback flow
- `E2E_USER_EMAIL` — optional test account email (default `listener@audiobooks-demo.com`)

Checks: desktop home/search/book/album, mobile pager + real touch swipe, axe WCAG 2 A/AA on main pages, and optional real audio playback. Exits non-zero when any check fails.
