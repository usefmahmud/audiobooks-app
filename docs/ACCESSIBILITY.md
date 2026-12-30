# Accessibility & performance notes

## Current automated checks

- `npm run e2e` runs Playwright + axe on home, book, album, library, now-playing and desktop/mobile; current run: **15/15**, zero axe violations on checked pages.
- `npm run verify` now includes `npm run perf:bundle`.
- Initial JS budget: **197.0 kB gzip** (budget 200 kB), measured from `dist/index.html` module preloads.
- New routes checked with axe on mobile (2026-12-30): author page, narrator page — **0 violations** each.
- CI workflow `.github/workflows/ci.yml` runs `npm run verify` (architecture, typecheck, unit tests, build, bundle budget) on every PR/push.

## What changed

- Lazy-loaded the mobile tab pager (Embla) and desktop player panel, removing Radix/Vaul/Embla from the initial dependency graph.
- Split vendor chunks: react, supabase, tanstack, radix-slot, radix-vendor, vaul, embla, lucide, ui.
- Cover images decode asynchronously; existing `loading="lazy"` retained.
- Player cover rotation has a reduced-motion fallback and now uses explicit 0°→360° keyframes.
- Bookmarks/toasts expose accessible action buttons; new dialogs keep titles/descriptions.

## Remaining manual audit

- [ ] 200% browser text zoom on home/book/library/now-playing: no clipped headings/actions.
- [ ] 320px width reflow: no horizontal scroll; fixed card sizes don't hide text.
- [ ] Keyboard walkthrough: skip to content, visible focus, dialog trap/return, shortcuts ignored inside inputs.
- [ ] Screen-reader pass on player transport and live progress announcements.
- [ ] Reduced-motion check for shared mini → now-playing transition.
- [ ] Axe on admin pages and settings/player sheets (not covered by current smoke set).
