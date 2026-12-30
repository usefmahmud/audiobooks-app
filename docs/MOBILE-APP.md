# Mobile app refactor plan — native feel on the web

Goal: on phones (≤760px) أصداء should feel like an installed app, not a responsive website. Desktop layout stays as-is.

## Library choice

- **Drawers / bottom sheets: Vaul** (`vaul@1.1.2`) through a shadcn-style `Drawer` in `src/components/ui/drawer.tsx`. It owns drag-to-dismiss, velocity, snap points, backdrop, scroll locking and close animations.
- **Tab pager: Embla Carousel** (`embla-carousel-react@8.6.0`). It owns touch tracking, snapping, velocity and RTL drag physics; the four primary tabs are rendered as real slides.
- **Radix Sheet stays only for desktop sheets**; custom touch/drag code and `use-swipe-navigation.ts` are removed.
- No full mobile UI framework (Ionic etc.) — it conflicts with the existing Tailwind/shadcn design and TanStack Router.

## Progress

- **Phase 1 — done:** mobile shell locks the viewport (`100dvh`), scrolls inside each screen surface, hides scrollbars, blocks overscroll/pull-to-refresh, handles top safe area, and resets scroll on route changes. Desktop remains a normal scrolling page.
- **Phase 2 — done:** `MobileTabsPager` uses Embla with four real slides (`/`, `/explore`, `/library`, `/signin`) in RTL order, `direction: 'rtl'`, and URL sync after the snap settles. Slides stay mounted so the next page is visible under the finger; each slide owns its own scroll. Embla options are stable across renders (initial `startIndex` captured once, static `watchDrag`), so navigation no longer re-inits the pager mid-transition and release animates smoothly instead of jumping.
- **Phase 3 — done:** the queue, speed, sleep-timer, bookmark and skip-settings overlays use Vaul/shadcn `Drawer` on mobile through `PlayerSheet`; desktop keeps Radix `Sheet` and the inline queue.
- **Phase 4 — done:** opening a player overlay (queue, bookmark, speed, sleep timer, skip settings) pushes a same-URL history marker, so Android/browser back closes the overlay first and stays on the page. Closing via UI removes the marker again. Tab swipes now push history entries (back returns to the previous tab), and a swipe that starts on a horizontal shelf at its edge hands off to the tab pager without stealing normal shelf scrolling.
- **Phase 6 — done:** manifest now has `id`, `display_override`, shortcuts and separate `any`/`maskable` icons; apple-touch-icon, offline.html, iOS title meta, dynamic theme-color and apple-touch-startup-image splash screens are in place. Service worker v2 keeps a waiting worker so the app shows an "update available" prompt before activating; offline navigations fall back to cached shell/offline page. Public catalogue reads (books, chapters, albums, genres, featured) use a network-first localStorage cache so offline pages render previously seen content. An install button appears when the browser fires `beforeinstallprompt`, and iOS Safari gets an Add-to-Home-Screen hint.
- **Offline audio downloads:** book pages can cache every chapter in Cache Storage (`asdaa-audio-v1`) with metadata in `asdaa-downloads`; the player resolves downloaded chapters to blob URLs first, so playback works offline. Library has a «التحميلات» tab with sizes, play and delete.
- **Discovery and QA:** Explore filters by author, narrator and genre with newest/oldest/title sorting plus result count. `npm run e2e` runs the committed Playwright + axe WCAG checks in `e2e/smoke.mjs`. Arabic fonts are self-hosted instead of Google Fonts.
- **Phase 5 — in progress:** mobile transport exposes shuffle and repeat, quick-skip intervals are configurable (10/15/30/60 back, 15/30/45/90 forward) and saved locally. Swiping the floating mini-player right/left moves to the next/previous chapter (RTL order) (taps still work, clicks after a swipe are suppressed). Swiping down on the full-screen player closes it with a slide-down animation and returns to the previous screen while playback continues in the mini-player; drags on sliders, controls and open drawers are ignored. Lock-screen QA on physical devices and a shared-element mini → full-screen transition remain.

## Current gaps after Phase 2

- **Snap points:** Vaul `Drawer` currently has one fixed height (`86dvh`); add peek/half/full snap points for the queue.
- **Back stack:** player overlays close on browser back; tab history policy and non-player dialogs are still to review.
- **Player polish:** mini-player → full-screen transition is still a route swap; swipe-down-to-dismiss is implemented; lock-screen QA on physical devices is pending.
- **PWA hardening:** update prompt, maskable icons, offline fallback, install button, iOS splash/hint and offline catalogue cache are done.
- **Forms/keyboard:** 16px inputs and safe areas are in place, but keyboard-safe bottom actions and scroll-into-view are not systematic.
- **Touch feedback:** some hover-only styles and missing pressed states remain.
- **Gesture policy:** Embla ignores drags starting on horizontal shelves (`watchDrag`) so shelves keep native scroll; edge hand-off inside one continuous gesture is not implemented in the library path.

## Principles

1. **One scroll container per surface.** The shell owns the viewport (`100dvh`), each pager slide owns its scroll body, drawers own their internal scroll.
2. **Use library physics.** Don't hand-roll drag/snap transitions; configure Vaul/Embla and keep UI state in React.
3. **RTL physically.** Tabs are ordered right-to-left (`/`, `/explore`, `/library`, `/signin`), Embla runs with `direction: 'rtl'`, and progress/time controls stay `dir="ltr"`.
4. **Desktop untouched.** Mobile behaviour is gated by `useIsMobile` / `max-[760px]` and desktop still renders the normal TanStack Router outlet.
5. **Accessibility stays.** Bottom nav links remain the primary controls (`aria-current`), sheets/drawers have titles/descriptions, and swipes are shortcuts only.

## Target architecture

```
src/features/shell/
  mobile-tabs-pager.tsx   Embla pager rendering the four real tab pages
  use-is-mobile.ts         760px media query hook
src/features/player/
  queue-drawer.tsx        Vaul Drawer wrapper around QueuePanel
  use-is-mobile.ts        player-local media query hook
src/components/ui/
  drawer.tsx              shadcn-style Vaul primitives (Root/Content/Title/Description)
  sheet.tsx               Radix sheet, desktop only going forward
```

- `MobileTabsPager` mounts all four lazy page components inside slides. Navigation updates the URL only after Embla emits `select`.
- Bottom nav taps navigate first; the pager effect calls `emblaApi.scrollTo(index)` so the selected slide animates in sync.
- Each slide is a full-height scroll container (`overflow-y-auto`) so scroll position is naturally preserved while the slide stays mounted.
- Horizontal shelves keep native scrolling via `watchDrag` returning false for scrollable ancestors.
- Desktop keeps `AppShell` → `{children}` exactly as before.

## Work plan

### Phase 1 — Mobile shell foundation (done)
- Lock viewport on mobile: `h-dvh overflow-hidden` shell.
- Hide scrollbars, set `overscroll-behavior-y: none`, prevent pull-to-refresh.
- Disable tap highlight/text selection on controls; `touch-action: manipulation`.
- Acceptance: 390×844 has `scrollWidth === 390`; only inner surfaces scroll; desktop unchanged.

### Phase 2 — Embla tab pager (done)
- Render four real slides with lazy page components.
- Configure `direction: 'rtl'`, `loop: false`, `align: 'start'`, `startIndex`.
- Sync URL after `select`; animate to index when navigation comes from bottom nav/topbar search.
- Each slide scrolls independently; add `overscroll-y-none` and hidden scrollbars.
- `watchDrag` blocks drag from inputs, sliders, dialogs and horizontal shelves.
- Acceptance at 390×844: next slide is visible during drag; release settles and updates the Tab bar; RTL order is correct; vertical scroll never changes tab; desktop has no pager.

### Phase 3 — Vaul drawer and remaining overlays
- Queue Drawer done: `vaul` Drawer with `h-[86dvh]`, safe-area padding, hidden title/description and close via backdrop/drag/button.
- Next: add snap points and migrate bookmark, sleep timer and speed sheets to Vaul on mobile; keep Radix Sheet on desktop.
- Accessibility: focus trap, Escape, labelled close, drag-only close never the only way out.
- Acceptance: drawer animates out fully before unmount; backdrop tap closes; list scrolls internally; desktop queue remains inline.

### Phase 4 — Navigation stack and hardware/browser back
- Overlay stack: opening a drawer pushes a history entry; Android back pops the overlay first; closing via button cleans it up.
- Back from non-tab screen returns to its tab; preserve per-tab scroll and search query.
- Acceptance: Android back closes queue → dismisses bookmark drawer → returns to library → then history back.

### Phase 5 — Mobile-native player polish
- Mini-player expands into full-screen player with a shared-element-style cover/title transition (reduced-motion fallback).
- Swipe-down-to-dismiss on the player top surface without hijacking sliders; queue drawer uses snap points.
- Media Session QA on physical iOS/Android: artwork PNG 512, lock-screen controls, background playback, interruption handling.
- Acceptance: lock-screen controls work; expand/collapse stays at 60fps; no page scroll; controls ≥44px.

### Phase 6 — PWA hardening and offline shell
- `standalone`, `display_override`, per-theme `theme-color`, apple startup images, maskable icons.
- Versioned service worker with an update prompt; cache shell only, never private API responses.
- Offline states/retry; no blank screen when network drops.
- Acceptance: install from Android Chrome/iOS Safari; last cached shell opens; update prompt appears once.

### Phase 7 — Forms, touch feedback and micro-interactions
- Keyboard-safe forms: scroll-into-view on focus, bottom actions lift above keyboard, 16px inputs.
- Active/pressed states on every control; no hover-only affordances on touch.
- Toast system for bookmark/queue/sleep/errors; optional `navigator.vibrate`.
- Acceptance: focus fields at 390×844 with keyboard open; no clipped actions; visible pressed states.

### Phase 8 — Performance, QA and release gate
- Budgets: 60fps drag/transition (transform/opacity only), no layout thrash, initial mobile JS ≤ 200KB gzip where practical, no font/image CLS.
- Matrix: iPhone SE 375×667, iPhone 14 390×844, Pixel 7 412×915, small Android 360×800; iOS Safari, Android Chrome, installed PWA.
- Automated: `npm run verify` on every PR; Playwright/CDP touch tests for tab swipe and drawer drag; manual lock-screen QA.
- Release gate: PR to `dev`, verify 390×844 and 1440×900, then one squash commit to `main`.

## Implemented with libraries

- Removed `use-swipe-navigation.ts` and custom page transforms; Embla now moves the real tab track with finger physics.
- Replaced the custom `QueueDrawer` drag code with Vaul; no manual touch state or premature unmount.
- Added `Drawer` primitives in `src/components/ui/drawer.tsx` and feature barrels for pager page imports.

## Definition of done for "feels like an app"

- Mobile is viewport-fit with one scroll body per surface and no page-level scroll.
- Next tab is real and visible during swipe; release settles then updates URL; RTL order matches the tab bar.
- Drawers animate fully on close, drag from the surface, respect safe areas and never disappear mid-way.
- PWA launches standalone with proper icons/theme/splash and update flow.
- Player works from lock screen; mini → full-screen transition is smooth.
- No hover-only controls, no tap highlights, no accidental text selection, no pull-to-refresh.
