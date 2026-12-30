# أصداء — Expanded roadmap (after the items 1–5 delivery)

Status: **proposal for the next phase**
Last delivery: `8f44854` — plan, player polish, Bookmarks 2.0, narrator/author/series/recs discovery, bundle budget and cover-spin fix.

Capacitor is intentionally **paused** until this plan’s foundation work is done.

## Guiding rules

- Small branches from `dev`; one outcome per PR; squash merge to `main`.
- Every branch: `npm run verify` (includes the 200 kB gzip budget) + relevant E2E/axe checks.
- No secrets in chat or git. Analytics events stay snake_case, no email/PII values.
- A feature is done only when it has an acceptance check, not just a commit.
- Prefer real catalogue data over fake demo metadata.

## Priority map

| Phase | Focus | Outcome |
|---|---|---|
| A | Content foundation + operations | Real author/narrator/genre metadata, permanent analytics URL, device QA |
| B | Search & discovery 2.0 | Faster search, author/narrator index, better recommendations, series/collections |
| C | Engagement & retention | Web push notifications, continue-listening reminders, listening stats |
| D | Listening depth | Downloads queue/resume, smarter sleep timer, notes/highlights, offline robustness |
| E | Platform & hardening | Security/RLS audit, observability, CI budgets, backups, accessibility closure |
| F | Native (later) | Capacitor Phase 0 after phase A–E and explicit approval |

## Phase A — Content foundation + operations (1 week)

### A1. Curate real catalogue metadata — `docs/content-seed`
- Fill `authors` / `narrators` / `genres` for the existing 4 books using verified sources.
- Link author_id/narrator_id/book_genres via admin taxonomy or a migration seed.
- Add 2–3 narrators so narrator pages and author pages are reachable from production.
- Acceptance: every published book has author, narrator and at least one genre; author/narrator/series pages show cards; `author_opened`/`narrator_opened` events land.

### A2. Permanent analytics URL — `chore/analytics-named-tunnel`
- Move Umami from the Cloudflare Quick Tunnel to a named tunnel/custom domain (or Tailscale Funnel).
- Update `UMAMI_URL`, Vercel `VITE_UMAMI_SRC`; add CSP `frame-ancestors` for the heatmap dashboard origin; redeploy and verify tracker + recorder.
- Add a daily `/api/heartbeat` + `/script.js` monitor that reports in Telegram.
- Acceptance: URL survives tunnel/server restart without redeploy; production events + replay chunks verified.

### A3. Execute device QA — `docs/device-qa-results`
- Run `docs/DEVICE-QA.md` on physical iPhone/Android and record results.
- Fix defects as separate bug branches before moving on.
- Acceptance: full matrix or explicit `not tested` rows with reasons; any failure has an issue/branch.

## Phase B — Search & discovery 2.0 (1–2 weeks)

### B1. Search 2.0 — `feat/search-v2`
- Replace client-only `arabicIncludes` filter with a Supabase RPC/search:
  - `search_books(query, genre, author_id, narrator_id, sort, limit, offset)` using normalized Arabic + trigram/ILIKE fallback.
  - Debounced search input with recent searches (localStorage), result counts, clear button, empty state.
  - Typo tolerance only if pg_trgm is enabled; otherwise normalized prefix/substring.
- Indexes: `books(title)` trigram/gin, author/narrator names; measure query plan.
- Acceptance: search typing stays <100 ms at current scale; author/narrator filters and sorting work together; existing catalogue offline cache still works; events `search_performed` include result count.

### B2. Author/narrator index pages — `feat/people-index`
- `/authors` and `/narrators` listing pages grouped alphabetically with book counts; link from Explore and footer.
- Add search/filter on the index; track `people_index_opened`.
- Acceptance: every author/narrator page is reachable from an index; empty state clear; RTL/mobile 44px pass.

### B3. Recommendations v2 — `feat/recommendations-v2`
- Use `play_events`/`progress` recency + author/narrator/genre weights; penalise books started but not completed; explain why (“لأنك استمعت لـ…”).
- Exclude already finished books; rotate/refresh daily; “see all” page.
- Empty/sparse metadata fallback stays as today.
- Acceptance: shelf updates after finishing a book within 24h (invalidate cache), excludes finished books, event `recommendation_clicked` added.

### B4. Editorial collections — `feat/collection-pages`
- Extend albums/series with editorial metadata: cover, curator note, tags; show both in one “مجموعات” entry.
- Add admin ordering controls; move series/album ordering into admin UI.
- Acceptance: admin can order books; public shelves preserve order; empty states handled.

## Phase C — Engagement & retention (1–2 weeks)

### C1. Web push notifications — `feat/web-push`
- PWA service worker push handler + VAPID keys stored server-side; `push_subscriptions` table with RLS per user; settings toggle with categories (new chapter, author, reminder).
- Backend: Supabase Edge Function/cron or Vercel cron sends notifications for scheduled releases; dedupe and unsubscribe on failure.
- Acceptance: subscribe/unsubscribe works on mobile Chrome; test notification received; disabled users get none; push endpoint never exposes secrets.

### C2. Continue-listening reminders — `feat/listening-reminders`
- Optional reminder after N days of inactivity; quiet hours; “استكمل من مكانك” deep link opens app/book at saved chapter/position.
- Acceptance: reminder respects quiet hours and opt-out; deep link restores exact chapter/position; tracked events `reminder_sent`, `reminder_clicked`.

### C3. Listening stats — `feat/listening-stats`
- Monthly/weekly listening time from `play_events` + progress; minutes, chapters completed, top genre;
- Profile/Library card; no public leaderboard.
- Acceptance: stats match seeded/test events within tolerance; privacy: user-only endpoint; no PII in analytics.

## Phase D — Listening depth (1 week)

### D1. Download manager — `feat/download-manager`
- Central downloads queue: pause/resume/cancel, retry failed chapter, Wi-Fi-only toggle, storage usage summary, delete all.
- Persist progress across reloads; cache signed URLs only while valid.
- Acceptance: cancel mid-book leaves no partial chapters; quota warning; works offline.

### D2. Smarter sleep timer — `feat/sleep-timer-v2`
- 30s fade option, fade-out at end of chapter, remember last duration; pause/resume behavior documented for background tabs.
- Acceptance: cancel restores volume exactly; end mode does not advance; unit tests for timer state.

### D3. Notes/highlights — `feat/bookmarks-notes-rich`
- Bookmark note editor with character counter, quick tags (مهم/مراجعة), export bookmarks to Markdown; group by chapter in book page.
- Acceptance: long notes don’t break mobile cards; export works; search covers notes.

### D4. Offline robustness — `feat/offline-v2`
- Queue mutations (progress, favorites, bookmarks) while offline and flush when online; conflict policy = latest server timestamp wins.
- Acceptance: offline favorite/note/progress updates appear after reconnect; no duplicate writes.

## Phase E — Platform & hardening (1 week)

### E1. Security/RLS audit — `security/rls-audit`
- Re-run RLS matrix for every table (anon/auth/admin), verify storage buckets, signed URL TTL, rate limits on auth and contact forms.
- Add tests for denied access; document findings and fixes.
- Acceptance: no cross-user read/write paths; service role key never client-side.

### E2. Observability — `feat/error-telemetry`
- Optional Sentry (or similar) with privacy scrubbing; track JS errors, failed signed URLs, service worker failures.
- Add `/health` style checks for Umami and app endpoints; alerts to Telegram.
- Acceptance: a forced test error appears in telemetry without PII; alerts fire once per incident.

### E3. CI & budgets — `ci/quality-gates`
- Enforce `npm run verify` + E2E + axe + bundle budget in CI; artifact preview URLs; migration drift check.
- Acceptance: PR fails when bundle >200 kB or axe serious violation; main stays green.

### E4. Accessibility closure — `a11y/audit-200-complete`
- Finish manual 200% zoom, 320px reflow, screen reader and keyboard audit from `docs/ACCESSIBILITY.md`.
- Add tests where automatable; document accepted trade-offs.
- Acceptance: checklist complete; no critical/serious axe issues across all routes.

## Phase F — Capacitor (later, not now)

Only after Phase A–E and explicit approval:
- Phase 0 spike from `CAPACITOR-PLAN.md` (Android first, real iPhone for background/lock-screen; native audio plugin bake-off).
- Decide app ID/domain, accounts, pricing/IAP, Sign in with Apple.
- Then shell → native audio → offline downloads → auth deep links → store submission.

## Suggested branch sequence

1. `docs/content-seed` + `chore/analytics-named-tunnel` + `docs/device-qa-results`
2. `feat/search-v2`, `feat/people-index`, `feat/recommendations-v2`, `feat/collection-pages`
3. `feat/web-push`, `feat/listening-reminders`, `feat/listening-stats`
4. `feat/download-manager`, `feat/sleep-timer-v2`, `feat/bookmarks-notes-rich`, `feat/offline-v2`
5. `security/rls-audit`, `feat/error-telemetry`, `ci/quality-gates`, `a11y/audit-200-complete`

## Estimate

- Phase A: 4–6 days (content + tunnel + device QA)
- Phase B: 7–10 days
- Phase C: 7–10 days
- Phase D: 5–7 days
- Phase E: 5–7 days
- Total: ~28–40 focused days, excluding Capacitor and store review.

## Immediate next actions

1. Seed real author/narrator/genre data for the four live books so the new pages are visible.
2. Lock the Umami URL to a permanent tunnel/domain and run the physical-device checklist.
3. Start `feat/search-v2` and `feat/people-index` as the first feature branches of the expanded plan.
