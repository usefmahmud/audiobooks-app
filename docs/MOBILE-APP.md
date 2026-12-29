# Mobile app refactor plan — native feel on the web

Goal: on phones (≤760px) أصداء should feel like an installed app, not a responsive website. Desktop layout stays as-is.

## Progress

- **Phase 1 — done:** mobile shell locks the viewport (`100dvh`), scrolls only inside `<main>`, hides scrollbars, blocks overscroll/pull-to-refresh, handles the top safe area, and resets the scroll body on route changes. Desktop remains a normal scrolling page.
- **Phase 2 — in progress:** tab swipe is now interactive — content follows the finger, snaps back below threshold, and hands off from horizontal shelves at their edges (including mid-gesture); adjacent-page peek and route transition polish pending.
- **Phase 3 — in progress:** queue uses a draggable bottom drawer; snap points and a shared `Drawer` primitive are pending.

## Current gaps

- **Page swipe is partial.** The tab swipe works only outside horizontal shelves because shelves consume the gesture. It needs one gesture owner (tab pager) with deliberate hand-off at shelf edges.
- **The queue is still a modal bottom sheet.** It is draggable now, but it has no snap states, no interactive backdrop, and no back-button handling; other sheets still behave like dialogs.
- **Desktop shell leaks into mobile.** Mobile keeps the web header, bottom spacing for fixed bars, page scrolling, and normal route swaps. There is no app-style viewport shell or route stack.
- **Route changes are instant swaps.** No swipe-follow drag, no back-swipe transition, no preserved scroll positions per tab.
- **Browser behaviours remain.** Text selection, tap highlight, rubber-band overscroll, visible scrollbars, pull-to-refresh, and long-press menus on controls.
- **PWA shell is minimal.** Standalone display works, but there is no themed splash/status-bar handling, maskable icons, update prompt, or offline catalogue state.
- **Player is close, but mobile-only controls still compete with the web transport.** Fullscreen player is static; no expand/collapse transition from mini-player, no queue snap, no background/lock-screen QA on devices.
- **No mobile navigation stack.** Android hardware back closes history pages, not overlays; there is no rule for sheet → screen → tab back order.
- **Forms and keyboard.** Inputs are 16px, but scroll-into-view on focus, keyboard-safe bottom actions, and sheet resizing with the keyboard are not systematically handled.
- **Touch feedback is inconsistent.** Hover styles are used on touch devices and pressed states are missing on several controls.

## Principles

1. **One scroll container per surface.** The shell owns the viewport (`100dvh`), screens own a single scroll body, sheets own their internal scroll.
2. **One gesture owner at a time.** Vertical scroll wins first; horizontal shelves win while they can move; otherwise the tab pager owns horizontal drag; sliders/inputs are always excluded.
3. **Native primitives, not web pages.** Tab bar, app bar, drawers, action sheets, back behavior, page transitions and safe areas are first-class components.
4. **RTL physically.** Tab order and swipe direction follow the right-to-left page arrangement; progress/time controls stay `dir="ltr"`.
5. **Desktop untouched.** Every mobile rule is scoped below the existing `min-[761px]` breakpoint or gated by `useIsMobile`.
6. **Accessibility stays.** Swipes are shortcuts on top of existing buttons/tabs; nothing is gesture-only. Focus, keyboard and reduced-motion remain supported.

## Target architecture

```
src/features/shell/
  mobile-shell.tsx        app bar + viewport body + tab bar + mini-player slot
  mobile-tab-pager.tsx    pointer-driven pager for the four primary tabs
  use-swipe-navigation.ts gesture arbiter (replaces ad-hoc touch listeners)
  use-android-back.ts     overlay → overlay close, then history back
src/components/ui/
  drawer.tsx              draggable bottom sheet/drawer primitive (snap points, backdrop, keyboard safe)
  action-sheet.tsx        mobile action list built on Drawer
  scroll-area.tsx         no-scrollbar touch scroll container with overscroll rules
src/features/player/
  queue-drawer.tsx        queue on Drawer, desktop keeps inline QueuePanel
  mini-player.tsx         expandable/collapsible player surface
  now-playing-page.tsx    full-screen screen (already done) with transition
```

- Primary tabs stay `/`, `/explore`, `/library`, `/signin`.
- The tab pager renders the active route only; drag shows a lightweight preview/peek of adjacent tabs and commits on release (or snaps back).
- Nested horizontal shelves keep native `overflow-x` scrolling. The arbiter checks whether the shelf can scroll in the gesture direction: if yes, the shelf wins; at its edge, the pager takes over (edge hand-off).
- Overlays are pushed onto a small in-app overlay stack so Android back and browser back close the top overlay first.
- Scroll positions are stored per tab and restored on tab return; tab switches reset scroll only when tapping the active tab again.

## Work plan

### Phase 1 — Mobile shell foundation (done)
Scope: `mobile-shell.tsx`, safe-area tokens, route scroll restoration, no browser-like chrome.
- Lock viewport on mobile: `h-dvh overflow-hidden` shell, one `<main>` scroll body per route.
- Hide scrollbars on touch scroll containers; `overscroll-behavior-y: none`; prevent pull-to-refresh.
- Disable text selection and tap highlight on controls; `touch-action: manipulation`.
- Keep header out of the scroll body only when a screen needs it; otherwise it scrolls with content.
- Acceptance: every tab at 390×844 has `scrollWidth === 390`; body scroll only inside the screen; no horizontal overflow; desktop unchanged.

### Phase 2 — Real tab pager and gesture arbitration
Scope: `mobile-tab-pager.tsx`, `use-swipe-navigation.ts`.
- Replace the `touchend`-only shortcut with pointer tracking and an interactive drag: content follows finger, releases navigate or snap back.
- RTL direction, velocity threshold, vertical-cancel, input/slider exclusion, sheet exclusion.
- Horizontal shelf lock with edge hand-off; nested shelves do not trigger tab changes while they can scroll.
- Keep bottom nav taps and `aria-current`; announce tab changes to assistive tech.
- Acceptance at 390×844: drag from content area, cards, and empty space works; drag inside a moving shelf scrolls the shelf; when the shelf hits its edge, a continued drag changes tab; vertical scroll never changes tab; `prefers-reduced-motion` switches to instant transitions.

### Phase 3 — Drawer primitive and mobile overlays
Scope: `drawer.tsx`, `action-sheet.tsx`, queue/bookmark/sleep overlays.
- Generalize the current queue drag behaviour: full-surface drag, backdrop opacity tied to drag, snap heights (peek/medium/full), scroll-at-top rule, safe-area padding.
- Queue uses Drawer on mobile, inline panel on desktop.
- Sleep timer and bookmark become action sheets/drawers on mobile, not floating dialogs.
- Accessibility: focus trap, Escape, `aria-modal`, labelled close, no drag-only close (button remains).
- Acceptance: drag from anywhere on the open drawer works while the internal list is at top; list scrolls when not at top; backdrop tap closes; desktop queue stays inline.

### Phase 4 — Navigation stack and hardware/browser back
Scope: `use-android-back.ts`, route history integration.
- Overlay stack: opening a drawer/sheet pushes a history entry; Android back pops the overlay first; closing via button cleans that entry.
- Back from a non-tab screen returns to its tab; tab back uses existing history; no infinite loops.
- Preserve per-tab scroll and search query.
- Acceptance: Android back closes queue → dismisses bookmark sheet → returns to library → then browser back; deep links open the right screen with a sensible back path.

### Phase 5 — Mobile-native player polish
Scope: `mini-player.tsx`, `now-playing-page.tsx`, `queue-drawer.tsx`.
- Mini-player expands into full-screen player with a shared-element-style transition (cover and title continuity, reduced-motion fallback).
- Full-screen player supports swipe-down-to-dismiss on the top surface without hijacking range sliders; queue drawer uses snap points.
- Media Session QA on physical iOS/Android: lock screen artwork uses PNG 512, next/previous, seek, background playback, interruption handling.
- Add chapter switching affordance and skip preference UI only if it does not crowd 390×844.
- Acceptance: play → lock screen controls work; expand/collapse stays at 60fps; no page scroll; all controls ≥44px.

### Phase 6 — PWA hardening and offline shell
Scope: manifest, icons, service worker, install/update UX.
- Display `standalone`, `display_override`, per-theme `theme-color`, apple touch startup images, maskable 192/512 icons.
- Versioned service worker with update prompt ("تحديث جاهز") and safe reload; cache catalogue shell only, never private API responses.
- Offline empty/error states; retry buttons; no dead blank screen when network drops.
- Acceptance: install from Android Chrome/iOS Safari; launch opens last cached shell; update prompt appears once; Lighthouse PWA checks pass.

### Phase 7 — Forms, touch feedback and micro-interactions
Scope: inputs, buttons, toasts, action sheets.
- Keyboard-safe forms: `scrollIntoView` on focus, bottom actions lift above keyboard, 16px inputs.
- Active/pressed states on every control; no hover-only affordances on touch.
- Toast system for bookmark saved, queue changes, sleep timer, errors; optional `navigator.vibrate` where supported (progressive enhancement).
- Acceptance: focus fields on 390×844 with keyboard open; no clipped save buttons; all controls have visible pressed/disabled states.

### Phase 8 — Performance, QA and release gate
Scope: device matrix, measurement, cleanup.
- Budgets: 60fps drag/transition (transform/opacity only), no layout thrash, first mobile load ≤ 200KB gzip initial JS where practical, no CLS from fonts/images.
- Device matrix: iPhone SE 375×667, iPhone 14 390×844, Pixel 7 412×915, small Android 360×800; iOS Safari, Android Chrome, installed PWA.
- Automated: Vitest for gesture/direction/arbiter helpers; Playwright/CDP touch tests for drawer drag and tab swipe; current `npm run verify`.
- Release gate: every phase ships behind its own PR to `dev`, verified at 390×844 and 1440×900, then main gets one squash commit.

## Immediate fixes shipped with this plan

- Queue drawer is now draggable from the whole drawer surface (when the list is at the top), in addition to close button and backdrop.
- Tab swipe allows drags anywhere in the main area and hands off from horizontal shelves only when the shelf cannot scroll further in that direction; edge-only restriction removed.
- Remaining gap intentionally deferred to Phase 2: true interactive pager preview/transition across the entire page (currently the tab change commits on release).

## Definition of done for "feels like an app"

- No page-level scroll on mobile chrome; every screen is viewport-fit with one scroll body.
- Swipe navigation works across the page with natural drag feedback and never fights shelves or controls.
- Drawers drag from anywhere, snap, respect safe areas and Android back.
- PWA launches standalone with proper icons/theme/splash and update flow.
- Player works from lock screen; mini → full-screen transition is smooth.
- No hover-only controls, no tap highlights, no accidental text selection, no pull-to-refresh.
