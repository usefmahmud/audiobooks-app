# أصداء — Capacitor & native app roadmap

Status: **proposal — no native code started**
Date: 2026-12-30
Scope: feasibility study for wrapping the existing React/Vite PWA with Capacitor 9, plus the larger development plan around it.

## 1. Executive decision

**Recommendation: Go — but as a bundled app with native capabilities, not as a remote-URL wrapper.**

Capacitor 9 is a good fit for the existing codebase (Vite 8, React 19, TanStack Router/Query, Tailwind 4, Supabase). It lets us reuse the catalogue, library, admin, RTL UI and design system while adding the two features the PWA cannot reliably provide on phones:

1. **Background audio with lock-screen / notification controls** — the main reason listeners want an installed app.
2. **Native offline downloads** — local files that survive WebView storage eviction and play in airplane mode.

Do **not** ship the current web app as-is inside a WebView. Apple's Guideline 4.2 rejects repackaged websites, and the current HTMLAudio + Media Session + Cache Storage implementation is not a native audio stack. The native shell should be a platform layer with real native behaviour, and the web PWA stays available alongside it.

**Sequence:** one-week Phase 0 spike → Android internal build first → iOS after the audio/auth/offline proof → store submission only after the native features below are working.

## 2. What exists today (baseline)

- React 19.2, Vite 8.3, TypeScript 5.9, TanStack Router 1.140, TanStack Query 5.62, Tailwind 4, Radix/shadcn primitives, Vaul, Embla.
- Supabase auth (`src/services/api/client.ts`, `src/features/auth/auth-provider.tsx`): Google OAuth and email magic links. `redirectUrl()` uses `window.location.origin`; `detectSessionInUrl: true`.
- Playback (`src/features/player/player-provider.tsx`): one HTMLAudio element, signed Supabase Storage URLs (`createSignedAudioUrl`, 3600s default) or downloaded blob URLs, queue/shuffle/repeat, speed, sleep timer, Media Session metadata, session restore.
- Downloads (`src/features/downloads/download-store.ts`): Cache Storage `asdaa-audio-v1`, metadata in `localStorage` key `asdaa-downloads`, playback through `URL.createObjectURL`.
- PWA (`public/sw.js`, `src/features/pwa/use-service-worker-update.ts`): service-worker shell cache, update prompt, manifest, offline fallback, iOS splash screens.
- Mobile UI already has a locked viewport, Embla RTL tab pager, Vaul drawers, back-stack handling, 44px targets, self-hosted Arabic fonts, RTL next/previous fixes.
- Build output is about **2.0 MB** in `dist/`; React/Vite version is modern enough to consume Capacitor 9 without a framework migration.

Known baseline gaps (from `docs/MOBILE-APP.md` and `docs/ROADMAP.md`): physical-device lock-screen QA, shared-element mini → full-screen transition, systematic keyboard-safe forms, mobile JS around 230 KB gzip versus the ≤200 KB target, and no native push or native storage layer.

## 3. Target architecture

Keep one web UI and one React state model. Isolate native behaviour behind adapters under `src/features/native/` so that browser, PWA and Capacitor builds share feature code.

```
src/features/native/
  platform.ts          isNativePlatform(), platform name, app version
  audio/
    player-engine.ts   PlayerEngine interface
    web-engine.ts      existing HTMLAudio implementation
    native-engine.ts   Capacitor audio plugin adapter
    media-session.ts   native lock-screen/notification metadata + event bridge
  downloads/
    download-store.ts  web Cache Storage implementation (existing)
    native-download-store.ts  Capacitor Filesystem + native metadata
  auth/
    deep-link.ts       appUrlOpen / universal-link callback handling
    native-oauth.ts    system browser + PKCE callback
  lifecycle/
    back-button.ts     Android hardware back → router / overlay stack
    app-state.ts       pause/resume, audio focus, network status
  notifications/       optional, later phase
```

### PlayerEngine

`player-provider.tsx` must not know which engine is active. Define one interface covering:

- `load(queue, startIndex, positionSec)`, `play()`, `pause()`, `seek(sec)`, `setRate(rate)`, `setVolume(volume)`
- `next()`, `previous()`, `setQueue(queue, index)`, `setRepeat(mode)`, `setShuffle(on)`
- events: state, time, duration, buffering/error, ended/next-item, interruption, route change

Two rules for the native engine:

1. **The queue lives in the native engine.** When iOS suspends JavaScript or Android Doze throttles timers, JS cannot be trusted to advance to the next chapter at the end of a file. Native playback must auto-advance through the queue and report the new index/position when the WebView resumes.
2. **The sleep timer belongs in the native layer** (or ends on an engine event). A `setTimeout` in JS is not reliable with the screen locked.

### Storage and offline data

- On native, session tokens move out of WebView `localStorage` into secure native storage (Keychain on iOS, Keystore on Android) through a Supabase storage adapter. WebView storage can be evicted under pressure.
- Catalogue cache can remain a cache, but downloaded audio and download metadata become native files + native metadata (SQLite or a small native store), not Cache Storage.
- Web keeps the existing Cache Storage implementation; native does not try to register the service worker.

## 4. Capacitor 9 fit

Capacitor 9.0.0 was released on 2026-11-30; 9.2.x is the current patch line as of late December 2026.

| Requirement | Capacitor 9 | This project |
|---|---|---|
| Node.js | 24+ | Server has 24.22.1 ✅ |
| Xcode (iOS) | 27+ | Needs macOS/Xcode 27 on the Mac mini — verify |
| Android Studio | 2026.1.4+ | Not installed yet; JDK also missing on this server |
| Minimum iOS | 16.0 | Acceptable phone floor |
| Minimum Android | 8.0 (API 26) | Acceptable |
| Android target | API 37 (Android 17) | New projects will target it |
| iOS project format | SwiftUI entry point, Swift Package Manager | New project, so no CocoaPods migration |
| Android release build | R8 enabled by default | Test shrinking rules with plugin classes |
| Cordova | Optional, included only if used | Not needed |

Important Capacitor 9 notes:

- Use a **bundled web build** (`webDir: 'dist'`), no `server.url` and no remote shell. Remote loading makes offline cold starts black-screen-prone and weakens the review position.
- `capacitor://localhost` on iOS has no service worker support. `npx cap sync` is not a PWA replacement; the app shell is already in the binary. Plan native storage for downloaded audio and data.
- iOS uses SwiftUI as the entry point; Android uses edge-to-edge and a foreground-service model for background audio. Test safe areas and system bars on both.
- Cordova compatibility is not part of this plan; all plugins must be verified Capacitor 9 packages.

### Proposed project identifiers (to confirm)

```ts
// capacitor.config.ts — proposal only
const config: CapacitorConfig = {
  appId: 'app.asdaa.audiobooks',
  appName: 'أصداء',
  webDir: 'dist',
  // no server.url: the web build is bundled into the app
}
```

- Display name: `أصداء` (Arabic) with an English fallback in store metadata.
- App ID `app.asdaa.audiobooks` is a placeholder; pick a reverse-domain ID owned by the owner before creating store records.
- Custom URL scheme `app.asdaa.audiobooks://auth/callback` for the OAuth/magic-link spike. For production, prefer Universal Links (iOS) / App Links (Android) tied to a controlled domain; custom schemes are claimable by other apps on Android.

## 5. Native audio engine study

This is the biggest technical risk: the current player is HTMLAudio + Media Session. It is fine on the web, but background playback and lock-screen controls in a WebView are not equivalent to a native media session. The picker below is a shortlist, not a final decision.

| Option | How it fits | Pros | Risks / work |
|---|---|---|---|
| Current HTMLAudio + Media Session | No new plugin | Already works in browser | Unreliable background/lock screen in WKWebView; JS timers suspended; not a production native player |
| `@capgo/capacitor-native-audio` | Native AVFoundation/Media3 engine | Free; remote URLs + HLS; background playback; notification/Control Center metadata; seek, rate, volume, currentTime events; built-in remote caching | Verify Capacitor 9 release, license, queue/auto-advance behaviour while locked, local-file playback and lock-screen skip buttons in the spike |
| `@smartcompanion/native-audio-player` | Native audio player plugin | BSD-2; v3 targets Capacitor 9 / iOS 16 / Android 26; streaming + local files; background; lock-screen controls; playlists; speed | Smaller ecosystem; verify maintenance, audio interruptions, offline paths and media-session metadata |
| `@capawesome-team/capacitor-audio-player` | Commercial Capawesome plugin | Mature background support; native media session since 8.4 | Requires a Capawesome Cloud plan — budget/licensing decision; do not assume it is free |
| `@capacitor-community/native-audio` | Community preloaded audio | Simple API | Latest major is from the Capacitor 7 era and asset-oriented; not the preferred streaming/background engine |
| Custom Capacitor plugin | Media3/ExoPlayer on Android, AVPlayer on iOS | Full control over queue, preload, caching, sleep timer, interruptions, media session, DRM later | Highest cost; only fallback if the shortlisted plugins fail the Phase 0 gates |

### Acceptance criteria for the chosen engine

These are mandatory before building UI around it:

1. Play a 30+ minute chapter with the screen locked; audio continues without gaps.
2. Lock-screen / notification shows cover, title, author and working play/pause, seek, skip next/previous.
3. At chapter end while locked, playback auto-advances to the next queue item (native queue, not JS-only).
4. Pause/resume from notification, control centre, headset and app all produce the same state; resume restores the correct chapter and position.
5. Handle phone-call/other-audio interruptions, headphone unplug, Bluetooth route changes, and audio focus loss.
6. Playback speed, sleep timer, and sleep fade behave while backgrounded.
7. Local downloaded chapter plays through the same engine in airplane mode.
8. Signed URL expiry is handled: a chapter started before expiry must not fail mid-playback or on the next chapter.
9. Battery drain and start-to-first-audio are measured on a real device and compared with a native reference player.

### Platform configuration to verify

- **iOS:** enable Background Modes → Audio, AirPlay, and Picture in Picture; configure `AVAudioSession` playback category and interruption handling; test on a physical iPhone (not only simulator).
- **Android:** foreground service with `mediaPlayback` type; permissions `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, and `POST_NOTIFICATIONS` on Android 13+; Media3 notification channel; audio focus; test Android 8 through Android 17.
- Signed URLs: current default is 1 hour. Long chapters and queued chapters can outlive the URL. Decide between refreshing before expiry, a longer TTL with smaller exposure, or a server-side streaming endpoint; measure before choosing.

## 6. Offline downloads in the native app

The web implementation (`asdaa-audio-v1` Cache Storage + `localStorage`) is not a native offline strategy: Cache Storage on the iOS custom scheme is not dependable, and WebView storage can be evicted.

Target implementation:

- Download to app-private storage via `@capacitor/filesystem` (or a native downloader that streams to disk; avoid loading a whole 3.5 MB chapter into JS memory if possible; audiobook chapters can be much larger).
- Store metadata (chapter IDs, sizes, paths, title/author/cover, downloaded time) in native storage: SQLite for the library, or a small file-backed store with Preferences for simple flags. Do not rely on `localStorage`.
- Play local files through the chosen native audio engine, not through a blob URL.
- Support progress, cancel, delete, storage usage, and a quota warning. Make download Wi-Fi-only optional.
- Atomic downloads: write to a temporary file, verify size/content, then rename; clean up partial files on launch/crash.
- Keep the same UI states as the web library: downloaded/not downloaded, progress, error, remove, size.
- Web downloads and native downloads are separate stores; existing web downloads do not migrate to native. Users re-download in the app.

Stretch (not MVP): background downloads on iOS (URLSession background configuration), resumable downloads across app kills, and automatic pruning of old downloads.

## 7. Auth and deep links in the native shell

Current code uses `window.location.origin` as the redirect URL, which becomes `capacitor://localhost` or `https://localhost` on device — neither is an acceptable OAuth/Supabase redirect target.

Target flow:

1. Web/PWA continues with the existing origin-based redirects.
2. Native opens Google sign-in in the **system browser** (`@capacitor/browser` / `ASWebAuthenticationSession` / Chrome Custom Tabs), not an embedded WebView.
3. Supabase redirects to the app's deep link: `app.asdaa.audiobooks://auth/callback` (spike) or a Universal/App Link (production).
4. `@capacitor/app` `appUrlOpen` listener exchanges the PKCE code / completes the session and routes to the requested screen.
5. Register the callback in Supabase Auth → URL Configuration for dev, staging and production; create the Google Cloud OAuth clients for iOS and Android; for magic links, configure Universal Links/App Links so email clicks return to the app.
6. If Google sign-in is offered on iOS, App Store rules also require **Sign in with Apple** (or an equivalent privacy-respecting option). Evaluate adding Apple sign-in before iOS submission.
7. Store the session in secure native storage rather than WebView localStorage; test cold start after force-quit, token refresh, and sign-out clearing the native store.

Implementation notes:

- Use Supabase PKCE flow for mobile; do not keep implicit tokens in URLs.
- Deep-link handler must be idempotent and must not open a second browser session.
- Universal Links/App Links need `apple-app-site-association` and `assetlinks.json`; this requires a controlled domain and hosting. Decide the domain before iOS submission.
- Keep email magic link as an option, but test it from Gmail/Outlook on a device — custom schemes are not always clickable from email clients.

## 8. Native UX and store scope

### Native-only value (also the answer to App Store Guideline 4.2)

- Background playback with lock-screen/notification controls and queue management.
- Offline library: download books, play downloads in airplane mode, manage storage.
- Native share sheet/deep links to a book; resume from the exact chapter and offset.
- Optional later: push notifications for new chapters/authors, home-screen widget for "continue listening", CarPlay/Android Auto.
- Native splash/icon, haptics, safe areas, Android hardware back handling, lifecycle pause/resume.

Do not submit until the first two are demonstrably working in a TestFlight/internal build. Apple's 4.2 guideline rejects apps that are just a repackaged website; a WebView with native audio and offline downloads plus the existing interactive library is a much stronger case than a bare shell. Have a demo account and reviewer notes ready.

### Store/compliance checklist

- Apple Developer Program and Google Play Console accounts (fees, agreements, tax/banking).
- App privacy/data-safety forms; privacy policy and terms URLs.
- Account deletion in-app if account creation is offered.
- Sign in with Apple if Google sign-in is offered on iOS.
- If paid content/subscriptions are added later: StoreKit / Play Billing and Apple/Google rules for digital goods. Do not add web checkout links in-app without reviewing the current rules.
- Content rights: confirm audiobook distribution rights and have documentation available for store review.
- Permissions: foreground media service + notifications on Android; audio background mode on iOS; no unnecessary permissions.
- Arabic store listing, screenshots, age rating, support URL, contact email.
- Release signing: Play App Signing; Apple certificates/provisioning via CI secrets; never commit keystores or API keys.

## 9. Bigger product roadmap around the native shell

The native work should ride on the existing web roadmap, not replace it.

### Now / v1.x — web + PWA polish (before or alongside native spike)

- Physical iOS Safari and Android Chrome playback QA.
- Player polish: next-chapter preload, sleep-timer fade UX, skip preference UI, shared-element mini → full-screen transition.
- Bookmarks 2.0 (edit note, undo delete, groups by chapter).
- Discovery: narrator pages, series/collections, "because you listened" shelf.
- Performance and accessibility: split remaining home chunk, image transformations for covers, axe pass, focus-visible at 200% text.

### v2.0 — Capacitor Android + iOS

- Phase 0 spike → Phase 1 shell → Phase 2 native audio → Phase 3 offline downloads → Phase 4 auth/deep links → Phase 5 store polish and submission.
- Android internal testing first; iOS TestFlight after native audio and offline pass on a physical iPhone.
- Keep the PWA install path; both clients share the same Supabase backend and web code.

### v2.x — native engagement features (only after v2.0 is stable)

- Push notifications (new chapter from followed author, continue-listening reminders); requires FCM/APNs and a server-side sender.
- Widgets/CarPlay/Android Auto if listening data justifies it.
- Optional account sync for bookmarks/notes across web and native (already server-backed; verify offline queue).
- Subscriptions/purchases only if the product model requires them, with StoreKit/Play Billing from the start.

### Platform/backend work

- Custom domain (needed for Universal Links/App Links and a stronger store story).
- Image transformations/CDN for covers; audio delivery metrics; error reporting (e.g. Sentry) with privacy review.
- CI: web checks + Android debug/AAB builds on Linux; iOS builds on a macOS runner or the Mac mini; signed release pipeline.
- Device test matrix: iPhone SE 375×667, iPhone 14/15 390×844, Pixel 7 412×915, small Android 360×800; Android 8/API 26 and latest; iOS 16 and latest.

## 10. Phased delivery plan and estimates

Estimates assume one developer using the existing codebase, a working native audio plugin, and no content/licensing blockers. Add 30–50% for review cycles and device surprises.

| Phase | Scope | Estimate | Exit criteria |
|---|---|---|---|
| **0 — Feasibility spike** | Branch `spike/capacitor`; add Capacitor 9 + Android project; bundle `dist`; try two audio plugins; test OAuth deep link; test Filesystem download; run on real Android (and iOS if Mac/Xcode ready) | 5–8 working days | All §5 acceptance criteria and §6/§7 proofs pass or a clear custom-plugin decision is made; ADR written |
| **1 — Native shell foundation** | `src/features/native` adapters; Capacitor config; guard PWA/service worker in native; safe areas/status bar; Android back button; app lifecycle; env config; build scripts and CI; app icons/splash | 5–8 days | Bundled app launches offline; navigation/RTL/44px pass on Android; debug APK produced from CI |
| **2 — Native audio** | `PlayerEngine`; chosen plugin; native queue/auto-advance; lock-screen/notification; interruptions/audio focus; preload; speed; sleep timer; signed-URL handling; parity with web player | 10–15 days | 30+ min locked playback; lock-screen controls; queue skip; interruption tests; no JS-only chapter advance |
| **3 — Offline downloads** | Filesystem downloader; progress/cancel/delete/quota; metadata store; native audio playback from local files; library download tab parity | 8–12 days | Airplane-mode playback from downloads; storage usage accurate; crash-safe partial downloads |
| **4 — Auth and deep links** | System-browser OAuth; PKCE/deep-link listener; magic-link/universal links; Supabase/Google config; secure session storage; Sign in with Apple if iOS + Google | 5–8 days | Cold-start session restore; Google + magic link return to app; sign-out clears native session |
| **5 — Polish and store release** | Native splash/icons, haptics, share, optional push; accessibility/performance; device matrix; privacy forms; store assets; TestFlight/internal testing; submission | 8–12 days | Store builds accepted; reviewer notes/demo account; crash-free smoke run on physical devices |

**MVP (Phases 0–5): roughly 7–10 focused weeks** to store-ready builds, plus App Review/Play testing time. The largest overrun risk is a missing native audio feature (queue auto-advance, local-file playback, lock-screen controls); a custom plugin adds roughly 2–4 weeks.

### Phase 0 spike checklist (what to prove before writing production UI)

- [ ] `npx cap add android` succeeds with Node 24; debug build runs on a real Android device.
- [ ] `npx cap add ios` on a Mac with Xcode 27; runs on a physical iPhone (simulator is not enough for background audio).
- [ ] Capacitor 9 plugin compatibility check (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios` all v9).
- [ ] Audio plugin A and B each pass the acceptance criteria in §5.
- [ ] Background playback while screen locked for 30+ minutes; battery drain logged.
- [ ] Lock-screen next/previous/seek, interruption and headphone-unplug handling.
- [ ] Queue auto-advance at chapter end while locked (native queue required).
- [ ] Signed URL expiry behaviour at chapter boundaries and during long playback.
- [ ] Filesystem download + local-file playback in airplane mode.
- [ ] Google OAuth system-browser round trip + magic link + cold-start session restore.
- [ ] `dist` app launches in airplane mode; no blank screen; service worker disabled/guarded in native.
- [ ] Plugin licenses/versions/maintenance confirmed; ADR records the choice and fallback.

## 11. Risks and mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| Apple rejects under Guideline 4.2 (repackaged website) | High | Bundle native audio/background + offline library; don't use remote URL shell; demo account + reviewer notes; be prepared to show the native features in review |
| Background audio/lock-screen behaves badly in WebView | High | Native audio plugin; Phase 0 spike first; keep `PlayerEngine` abstraction; custom Media3/AVPlayer plugin fallback |
| JS queue/timer suspended while locked | High | Queue + sleep timer in native engine; test locked chapter transitions; never rely on React timers for background behaviour |
| Service Worker / Cache Storage unavailable in native | High | Native Filesystem + native metadata; guard service-worker registration; bundled dist; test airplane-mode cold start |
| OAuth/magic-link redirects fail in WebView | Medium | System browser, PKCE, custom scheme/universal links, Supabase allowlist, staging/prod callbacks; test from real email apps |
| WebView storage evicted / session lost | Medium | Secure native session storage; cache is only a cache; native metadata for downloads |
| Signed URL expires mid-session | Medium | Refresh before expiry or longer TTL/streaming endpoint; test long chapters and next-chapter preload |
| Build toolchain: Xcode 27/macOS, Android Studio 2026.1.4/JDK, signing | Medium | Verify Mac mini/Xcode; install JDK/Android SDK; CI runners; document release signing; don't block Android on iOS |
| Plugin license/maintenance (paid Cloud-only options) | Medium | Prefer free/BSD/MIT candidates proven in spike; budget if commercial; abstract plugin behind engine interface |
| Store review delay / additional policy requirements | Medium | Sign in with Apple if Google login; account deletion; privacy forms; content rights; buffer in schedule |
| WebView cross-platform bugs (edge-to-edge, safe area, fonts, RTL) | Medium | Device matrix; test iOS 16 + latest, Android 8 + latest; keep desktop/web E2E; visual checks on device |
| Scope creep into push/widgets/payments | Low–Medium | Keep v2.0 MVP to audio + downloads + auth; defer engagement features to v2.x |

## 12. Open decisions needed before Phase 0

1. **Platform order:** Android first (buildable on this Linux server once JDK/Android Studio are installed) or both in parallel? iOS needs the Mac mini with Xcode 27 and an Apple Developer account.
2. **App identity:** confirm app ID (`app.asdaa.audiobooks` placeholder), display name, scheme, and whether a controlled custom domain exists for Universal/App Links.
3. **Accounts/budget:** Apple Developer Program and Google Play Console ownership/payment; approval for a paid audio plugin if the free candidates fail.
4. **Product model:** free app for now, or paid books/subscriptions? Paid digital content changes store billing/compliance scope.
5. **Sign in with Apple:** confirm adding it for iOS if Google sign-in stays.
6. **Native scope for v2.0:** is push notifications in MVP or deferred? Any on-device widget/CarPlay expectation?
7. **Crash/analytics:** choose telemetry (e.g. Sentry) and privacy posture before store forms.
8. **Content rights:** confirm audiobook distribution rights and any store documentation needed.

## 13. Recommendation and immediate next steps

1. Approve this plan and answer §12 decisions (at least platform order, app ID, accounts).
2. Run the Phase 0 spike on a branch; do not merge native scaffolding into `main` until the audio, offline, and auth gates pass.
3. Start Android on the Linux server after installing JDK + Android Studio; prepare the Mac mini/Xcode 27 for iOS.
4. Record the chosen audio engine and shell decisions in an ADR (`docs/adr/0001-capacitor-native-shell.md`) with the spike results.
5. Ship the native MVP only when background/lock-screen playback, offline downloads, and auth cold-start are verified on physical devices.

## References

- Capacitor 9 support policy (Node 24, Xcode 27, Android Studio 2026.1.4, iOS 16, Android 8): https://capacitorjs.com/docs/main/reference/support-policy
- Capacitor 9 update guide (SwiftUI entry, SPM, R8, cordova optional): https://capacitorjs.com/docs/updating/9-0
- Capacitor 9 GA announcement (Nov 30, 2026): https://ionic.io/blog/capacitor-9-now-generally-available
- Capawesome Capacitor 9 upgrade guide: https://capawesome.io/blog/capacitor-9-upgrade-guide/
- Capawesome background audio guide (plugin/foreground service setup): https://capawesome.io/blog/how-to-play-audio-in-the-background-in-capacitor/
- `@capgo/capacitor-native-audio`: https://www.npmjs.com/package/@capgo/capacitor-native-audio
- `@smartcompanion/native-audio-player`: https://www.npmjs.com/package/@smartcompanion/native-audio-player
- `@capacitor-community/native-audio`: https://github.com/capacitor-community/native-audio
- Supabase native mobile deep linking: https://supabase.com/docs/guides/auth/native-mobile-deep-linking
- Supabase redirect URLs (mobile custom schemes): https://supabase.com/docs/guides/auth/redirect-urls
- Apple App Review Guideline 4.2 (minimum functionality): https://developer.apple.com/app-store/review/guidelines/
- Capacitor discussion on service workers under `capacitor://` and WebView storage: https://github.com/ionic-team/capacitor/discussions/8627
