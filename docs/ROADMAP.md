# أصداء — Roadmap

## Done
- Data layer, Supabase schema/RLS/storage, seed data.
- Auth (Google + magic link), catalogue, albums, library, bookmarks, favorites, admin dashboard.
- Persistent player, queue, shuffle/repeat, speed 0.5×–3× sheet, volume/mute, sleep timer, session restore after refresh/timeout retry, Media Session, signed-URL retry.
- Feature-based source layout, kebab-case files, shadcn primitives, Tailwind v4.
- Arabic-normalized search.
- PWA manifest, icons and shell offline fallback.
- Mobile: locked viewport shell with one internal scroll body, swipeable hero and rows, swipe navigation between primary tabs, bottom-drawer queue, full-screen now-playing, compact book hero, 2-column catalogue, sticky search, motion, safe areas and 44px touch targets.
- Route-level code splitting for non-home pages.

## Next (priority order)
- **Next delivery plan (items 1–5)** — see [NEXT-PLAN.md](NEXT-PLAN.md) for player polish, Bookmarks 2.0, discovery, performance and accessibility.
- **Mobile native-feel refactor** — see [MOBILE-APP.md](MOBILE-APP.md) for the full phased plan (shell, tab pager, drawers, back stack, PWA).
- **Capacitor 9 native app** — see [CAPACITOR-PLAN.md](CAPACITOR-PLAN.md) for the feasibility study and phased native roadmap (background audio, offline downloads, auth deep links, store release).
1. **Playback verification on physical iOS Safari and Android Chrome** — confirm autoplay, background/lock-screen controls and signed-URL expiry on real devices.
2. **Player polish** — next-chapter preload, sleep-timer fade UX and skip preference UI.
3. **Offline audio** — optional downloads with storage quota and explicit remove controls; keep shell offline fallback.
4. **Bookmarks 2.0** — inline edit note, undo delete and bookmark groups by chapter.
5. **Discovery** — narrator pages, series/collections, “because you listened” shelf from play history.
6. **Performance** — split the remaining home chunk, preload next route, image transformations for covers.
7. **Accessibility** — axe pass, screen-reader labels for player controls and focus-visible audit at 200% text.

## Continuous improvement loop
A weekly review checks production and the repo, compares against this roadmap, and reports the three highest-impact next changes before any code is changed.
