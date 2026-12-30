# أصداء — Next delivery plan (items 1–5)

Status: **agreed direction — execution starts on feature branches**
Date: 2026-12-30
Scope: everything in the “what next” list except Capacitor (item 6 is tracked separately in `CAPACITOR-PLAN.md`).

## Working agreement

- Branch from `dev`; keep each branch small enough for one reviewable outcome.
- One feature/fix per branch, with a PR to `dev`; merge to `main` with a squash commit per milestone.
- Small commits inside a branch; no secrets, no direct pushes to `main`.
- Every branch must pass `npm run verify` and relevant E2E checks before merge.
- New user-facing events go through `src/features/analytics` and are listed in `~/stacks/umami/README.md` when added.
- No remote-only fixes: verify against production after deploy.

## Priority order and branch map

| # | Outcome | Branches |
|---|---|---|
| 1 | Stable analytics URL + real-device QA | `chore/analytics-public-url`, `docs/device-qa` |
| 2 | Player polish | `feat/player-next-preload`, `feat/player-sleep-timer`, `feat/player-shared-transition` |
| 3 | Bookmarks 2.0 | `feat/bookmarks-edit-undo`, `feat/bookmarks-groups` |
| 4 | Discovery | `feat/narrator-pages`, `feat/series-schema`, `feat/recommendations-shelf` |
| 5 | Performance + accessibility | `perf/home-bundle`, `perf/cover-images`, `a11y/audit-200` |

Work can overlap in planning, but only one branch per area is open at once to avoid rebase churn.

---

## 1. Stable analytics URL + real-device QA

### Goal

Analytics must keep working after a server/tunnel restart, and the core listening experience must be verified on physical iOS and Android devices rather than only Chromium/CDP.

### 1a. Permanent Umami URL

Current state: Umami 3.5.1 runs on `127.0.0.1:3101` behind a temporary Cloudflare Quick Tunnel (`https://instead-farmer-bacteria-prediction.trycloudflare.com`). The tracker URL is baked into the Vercel build through `VITE_UMAMI_SRC`.

Steps:

1. Pick a permanent exposure:
   - preferred: Cloudflare Named Tunnel + a hostname such as `analytics.<domain>` (needs Cloudflare account/domain access), or
   - Tailscale Funnel for `usef-server-01` if enabled in the tailnet admin console (`tailscale funnel --bg 3101`), or
   - a reverse proxy with a custom domain and TLS.
2. Keep the tracker script + `recorder.js` publicly reachable over HTTPS; the dashboard can be protected separately if desired.
3. Update `UMAMI_URL` in `~/.hermes/secrets/umami-admin.txt` and `VITE_UMAMI_SRC` in Vercel (production + preview); redeploy and verify events with a real (non-bot) browser user agent.
4. Check the heatmap live preview: Umami embeds the tracked page in an iframe beneath the dashboard; if framing is blocked, add the dashboard origin to a `Content-Security-Policy: frame-ancestors` header for the app (currently no CSP is configured). Prefer adding this only after the permanent URL is known.
5. Add a small monitor: once a day, curl `/api/heartbeat` and `/script.js`; alert in chat if non-200. Keep the Quick Tunnel only as an emergency fallback.

Acceptance:

- Public tracker URL survives a server/tunnel restart without a Vercel redeploy.
- Production pageview + one custom event land under `audiobooks-app-henna.vercel.app` with a normal user agent.
- Dashboard timeout/alert exists if the analytics endpoint stops responding.

Blocked on: owner providing/collaborating on a domain or named-tunnel credentials (or enabling Tailscale Funnel). Until then keep the Quick Tunnel and avoid publishing its URL.

### 1b. Real-device QA

Create `docs/DEVICE-QA.md` with a checklist and evidence format (device, OS, browser, build, result, screenshot/log):

- **Playback:** first play (autoplay policy), pause/resume, speed, skip intervals, next/previous, chapter auto-advance at end, seek on waveform.
- **Background/lock screen:** lock screen for 30+ minutes; controls (play/pause/next/previous/seek) from lock screen/notification/headset; interruption by call and other audio apps; headphone unplug; Bluetooth route change.
- **Offline:** download a book on Wi-Fi, airplane mode, cold-start app, play downloaded chapter, delete download, confirm storage size.
- **Auth/session:** magic link and Google sign-in from device browser, session restore after force quit, sign-out.
- **UI:** RTL next/previous direction, mini-player swipe left/right, safe areas, keyboard forms, 44px targets, no horizontal overflow, PWA install and splash/icon.
- **Network:** slow/offline behavior, retry errors, signed URL expiry at chapter boundary.
- **Analytics (web/PWA only):** pageview on navigation, local event, replay/heatmap sample; no tracking in sign-in/admin recording.

Devices: iPhone SE 375×667 + iPhone 14/15 390×844 (Safari + installed PWA), Pixel 7 412×915 + small Android 360×800 (Chrome + installed PWA), Android 8 and iOS 16 where available. If no physical iOS device is reachable, mark iOS rows as **not tested** rather than passed.

Acceptance: checklist completed for Android and iOS or explicit `not tested` rows with the reason. Any failure becomes a separate bug branch before moving on.

---

## 2. Player polish

### 2a. Next-chapter preload — `feat/player-next-preload`

Problem: every chapter start fetches a fresh signed URL and waits for `loadedmetadata`; transitions can gap, especially on mobile data.

Plan:

- Add a lightweight `useChapterPreload` hook inside `src/features/player/` that, once the current chapter is playing or has metadata, obtains the next queue item's audio URL (downloaded blob URL if available, otherwise `createSignedAudioUrl` with a short-lived cache) and warms it.
- Prefer a bounded LRU of signed URLs (2–3 entries) with expiry-aware refresh; never hold a full audio buffer in JS memory.
- Start preload on `playing` or after ~2 seconds of stable playback; abort on pause > 30s, chapter change, queue change, or unmount.
- Reuse the preloaded URL when advancing; fall back to the existing fetch path on failure.
- If the next chapter is downloaded, resolve its blob URL once and preload that instead.
- Track `next_chapter_preloaded` / `preload_failed` (no PII, chapter/book IDs only).

Acceptance: no audible gap or at most the existing gap on a throttled network; no duplicate downloads for the same chapter; navigating quickly through 5 chapters does not leak audio elements/URLs; signed URL expiry still retries cleanly.

### 2b. Sleep timer polish — `feat/player-sleep-timer`

Current code fades the volume over the last 15 seconds for minute timers and handles `end` in `handleEnded`.

Plan:

- Make the fade window explicit in settings (e.g. 15s/30s) or at least ensure the fade curve is smooth and restores volume exactly after cancel/expiry.
- Handle the `end` timer consistently: pause at end of current chapter, save progress, leave queue intact, show a brief “تم إيقاف التشغيل” status.
- Resume behavior: if the timer expired while the app was backgrounded, apply it on `visibilitychange`/next tick rather than resuming audio unexpectedly.
- Document the browser limitation: JS timers are throttled in background tabs/WebViews; native timer belongs to Capacitor later.
- Track `sleep_timer_finished` with mode/minutes (already partly present).

Acceptance: cancel restores volume; timer at 5 minutes fades and pauses; `end` pauses on chapter end and does not advance; tests for the timer state machine/pure helpers; real-device background behavior documented.

### 2c. Shared-element mini → full-screen transition — `feat/player-shared-transition`

Current code has `viewTransitionName: 'player-cover'` and `startViewTransition` in the mini-player, but it has not been verified across browsers/reduced motion.

Plan:

- Verify the transition with a real browser (and CDP touch): mini cover, title, play button → now-playing cover, title, controls; reverse on close.
- Ensure the now-playing cover is circular and rotating (already in production), and the transition does not conflict with the spin animation or `-scale-x` RTL icons.
- Add a reduced-motion path that skips shared transitions and uses a simple opacity swap.
- Measure frame drops and layout shift on mobile; avoid animating layout properties.
- Add/adjust E2E assertions for route and transition fallback (not pixel-perfect).

Acceptance: no flash/jump in Chromium; fallback works when `document.startViewTransition` is absent or reduced motion is on; player keeps playing in both transitions.

---

## 3. Bookmarks 2.0

Current data model: `public.bookmarks (id, user_id, chapter_id, position_sec, note, created_at)`, with `chapters`/`books` joined in the API. Existing UI can add and delete; notes are read-only; deletion has no undo; list is flat.

### 3a. Inline edit + undo — `feat/bookmarks-edit-undo`

- API (`src/services/api/library.ts`): add `updateBookmark({ userId, bookmarkId, note })`; keep `note` trimmed, max 500 chars; add unit tests for validation if extracted to a helper.
- API: `deleteBookmark` returns the deleted row (use `.select().single()`), enabling client-side undo without a new schema.
- Bookmark row on book page and library: “تعديل الملاحظة” inline input/save/cancel; optimistic update with rollback on error; RTL labels; 44px controls.
- Delete → optimistic remove + toast with **تراجع** action; undo re-inserts the saved row (`addBookmark`) and refreshes queries; if undo fails, show error and restore list.
- Keep analytics: `bookmark_updated`, `bookmark_deleted`, `bookmark_undo`.
- Tests: unit tests for note validation; Playwright E2E for edit + delete + undo on mobile viewport.

Acceptance: note can be edited and persists after reload; delete can be undone within the toast window; refreshing after delete/undo matches server state; keyboard/focus behavior accessible.

### 3b. Groups and jump — `feat/bookmarks-groups`

- Group library bookmarks by book, then chapter, ordered by book progress/last updated; show chapter title and timestamp; collapse/expand groups on mobile.
- Book page group by chapter for the open book; show note preview; tap jumps to the saved moment (existing resume path).
- Add `library_bookmarks_grouped` view (pure selector) + tests; no schema change required.
- Add search/filter by book title or note (Arabic-normalized search from `utils/normalize-arabic`).
- Ensure empty states and very long notes are truncated with `line-clamp` (fixed sizes, no card growth; respect the existing mobile layout rule).
- Analytics: `bookmark_jumped`, `bookmark_filtered`.

Acceptance: grouping is stable across reloads, long notes don’t break mobile layout, jump resumes from exact position, and axe checks pass on the library/bookmark tabs.

---

## 4. Discovery and catalogue

### 4a. Narrator pages — `feat/narrator-pages`

- Add `/narrators` index (optional) and `/narrators/$slug` pages listing published books and albums featuring the narrator.
- `narrators` currently has `id`, `name`; add `slug` via migration (`2026…_narrator_slug.sql`), backfill existing rows, unique index, and update admin create/update paths. If slugs are risky for Arabic names, use slug derived from name + short suffix logic (same approach as books), with fallback to id.
- Add `fetchNarratorBySlug`, `fetchBooksByNarrator` queries; link narrator name on book page and catalogue cards; add breadcrumb/back link and empty state.
- Include narrator page in sitemap-like internal links; track `narrator_opened`.

Acceptance: every published book with a narrator links to a working page; unknown slug returns a clear empty/not-found state; RTL layout passes mobile checks.

### 4b. Series/collections — `feat/series-schema`

- Add `series` (`id, title, slug, description, cover_path, status, position?`) and `book_series (series_id, book_id, position)` with RLS matching public catalogue reads and admin writes.
- Admin CRUD pages for series and assigning books; public `/series/$slug` page with ordered books and “شغّل السلسلة” action (reuse `chaptersToQueue`).
- Link series on book page; show series shelf on home if any published.
- Alternatively use existing `albums` for curated collections; series is for ordered works. Do not duplicate semantics: albums remain editorial mixes; series are numbered reading/listening orders.
- Migration + generated types; tests for ordering and empty states; analytics `series_opened`, `series_play_clicked`.

Acceptance: admin can create series and add/remove books; public page renders ordered items; deleting a book doesn’t break series; RTL/mobile checks pass.

### 4c. “Because you listened” shelf — `feat/recommendations-shelf`

- Derive taste from the user’s most recent `progress` (and `play_events` if readable) — authors, narrators, genres — excluding books already finished or currently in progress.
- Client-side scoring for a small catalogue (score matches; freshness fallback); no ML/backend service in this phase.
- Show one shelf on Home for signed-in users with ≥1 played book; signed-out/no-history users see featured/album fallback (or hide).
- Cache result per user/day in localStorage with invalidation on progress change; track `recommendation_impression` (once per shelf render) and `recommendation_clicked` with book id.
- Respect existing RLS/read only public data; no PII in events.

Acceptance: shelf excludes completed books, updates after finishing a book within a day, doesn’t appear for new users, and stays performant on the home chunk.

---

## 5. Performance and accessibility

### 5a. Bundle and route performance — `perf/home-bundle`

- Measure with the production build: current gzip total is ~230–240 KB across vendor/route chunks; target ≤200 KB initial mobile JS.
- Identify what is loaded on first paint: lazy-load non-critical UI (search dialog, queue drawer/player sheet, desktop-only Radix sheets, secondary home sections), keep the mini-player/player controls in the initial path.
- Move remaining admin/import-heavy code behind `lazyRouteComponent`; confirm no feature imports defeat the split.
- Preload the next likely route only after idle/hover; don’t preload all tabs on mobile data.
- Add `scripts/check-bundle.mjs` with gzip budgets and a `perf:bundle` script; include in verify or CI report.
- Acceptance: mobile entry budget ≤200 KB gzip (or documented remaining delta), no regression in LCP/TBT in local Lighthouse/Playwright timing checks, route navigation still <100ms cached.

### 5b. Cover/image delivery — `perf/cover-images`

- Audit cover URLs (`coverUrl` public Supabase Storage); add responsive sizes where Supabase image transformation is available or generate/upload small thumbnails at seed/upload time.
- Set `loading="lazy"`, `decoding="async"`, width/height or aspect ratio to prevent CLS; keep fixed card dimensions (no layout growth with long titles).
- Preload only above-the-fold hero images; avoid preloading offscreen carousels.
- Add test/lighthouse check for no CLS from covers; verify offline cached covers still render.

### 5c. Accessibility pass — `a11y/audit-200`

- Run axe on all routes (home, explore, book, album, library, signs in admin, now-playing, queue/speed/sleep/bookmark sheets) in light and dark themes.
- Test 200% text zoom and 320px width reflow; ensure no clipped controls, truncation works, fixed heights don’t hide actions.
- Keyboard: focus-visible audit, skip link, dialog focus trap/return, player shortcuts do not trigger inside inputs, RTL tab order.
- Screen reader names for icon-only buttons, live regions for player state/errors, `aria-current` on nav; reduced-motion verification.
- Commit a11y results doc + E2E axe assertions; fix all serious/critical violations; document any accepted trade-offs.

Acceptance: zero axe serious/critical violations on the tested routes, all interactive controls reachable and labelled, reflow/text-zoom pass, reduced-motion path verified.

---

## Delivery sequence

1. Land this plan (`docs/NEXT-PLAN.md`).
2. Start **2a player preload** and **3a bookmarks edit/undo** in parallel branches if capacity; otherwise 2a first.
3. While waiting for a permanent analytics domain/device access, complete **5a/5b/5c** and **3b**; then **4a/4b/4c**.
4. Real-device QA and permanent Umami URL are release gates, not coding blockers; record status on each PR/report.
5. After each merge, deploy to production, run production smoke, and check Umami for regressions/new event names.

## Estimate (focused developer-days)

- 1: 1–2 days coding + owner/domain/device access (blocked items tracked separately)
- 2: 4–6 days (preload 1–2, sleep 1–2, transition 1–2)
- 3: 3–4 days (edit/undo 2, groups 1–2)
- 4: 5–7 days (narrators 2, series 2–3, recommendations 1–2)
- 5: 3–4 days (bundle 1–2, images 1, a11y 1–2)

Total: roughly 16–23 focused days, excluding store/native work and physical-device availability.
