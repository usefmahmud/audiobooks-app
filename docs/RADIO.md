# أصداء — RADIO system design

This document is the working design contract for the web and mobile audiobook experience. It follows **RADIO**: Requirements, Architecture, Data Model, Interface, Optimizations. Every significant change should update the relevant section when it changes a contract or a trade-off.

## 1. Requirements

### Users and jobs
- **Guest:** discover books, inspect a title and start a preview/sign-in path.
- **Listener:** resume across devices, queue chapters, control speed/sleep, save bookmarks and favorites.
- **Admin:** publish books, chapters, albums, taxonomy and media without touching SQL.

### Functional requirements (v1)
1. Browse home shelves, explore/search, book and album details.
2. Persistent audio player with queue, speed, sleep timer, resume progress and media-session controls.
3. Library: continue listening, favorites and bookmarks.
4. Auth: Google and magic link; profile with playback preference.
5. Admin: catalogue CRUD, chapter media upload, cover upload, taxonomy and publishing status.
6. PWA: installable shell with offline navigation fallback.

### Non-functional requirements
- **Mobile-first but desktop-complete:** 320–1440px; mobile gets bottom navigation + mini player; desktop gets a Spotify-like rail, content canvas and persistent player column when playing.
- **Accessibility:** WCAG 2.2 AA target; 44px touch targets; keyboard operable player/carousel/dialogs; visible focus; `prefers-reduced-motion`.
- **Performance:** first route should stay small; non-home routes lazy load; covers lazy load; audio starts from signed URL with retry.
- **Reliability:** signed URLs refreshed on failure; progress persisted on pause/seek/pagehide; offline shell fallback.
- **RTL Arabic:** logical CSS properties, correct timecode direction, Arabic-normalized search.

## 2. Architecture

### Feature-based layers and dependency direction
```
app/                 router + composition
  └── features/      user-facing capabilities (catalog, player, library, auth, admin, shell)
        └── shared-features/  reusable feature compositions (catalog-ui)
        └── libs/    shared foundations
              ui/       design tokens + primitives + cn (no domain/API imports)
              domain/   models, formatting, search, business rules (no UI/API imports)
              api/      Supabase client + query/mutation functions (may use domain)
```
Rules:
- Features own their UI, local hooks and state providers (`auth-provider`, `player-provider`).
- `features/*` may import `libs/*`, `shared-features/*`, and another feature only through its `index.ts` public entry.
- `shared-features/catalog-ui` hosts catalogue presentation used by more than one feature (cover, book card, states).
- `libs/ui` knows nothing about books, chapters or Supabase.
- `libs/domain` is pure TypeScript; it can be tested without React or a browser.
- `libs/api` owns all Supabase calls; feature files do not call `supabase.from()` directly.
- Deep imports into another feature are forbidden. `scripts/check-architecture.mjs` enforces rules and kebab-case; it runs in `npm run arch:check`.

### Feature shape
Features start flat. When a feature grows, it gets **internal modules** with their own public entry points instead of artificial top-level features:
```
features/player/
  index.ts
  player-panel.tsx
  mini-player.tsx
  now-playing/
  queue/
  sleep-timer/
```
No file in a module imports `../../` parents or deep entries of another feature. Naming stays kebab-case for every file; exports stay PascalCase components / camelCase functions.

## 3. Data Model

### Server entities (Supabase)
- `books` (title, slug, description, cover_path, author_id, narrator_id, language, status, rights_note, published_at)
- `chapters` (book_id, title, position, audio_path, duration_sec, peaks)
- `albums` + `album_books` (many-to-many ordered)
- `authors`, `narrators`, `genres`, `book_genres`
- `profiles` (name, avatar_url, role, playback_speed)
- `favorites`, `bookmarks`, `progress` (per user/chapter position + completed), `play_events`
- Storage buckets: public `covers`, private `audio` (signed URLs only).

### Client state ownership
| State | Owner | Rule |
|---|---|---|
| Search query, filters, tabs | URL / router | shareable, back-button friendly where possible |
| Server data (books, progress, bookmarks) | TanStack Query | keyed by user + entity; invalidate after mutations |
| Session/profile | `libs/auth` provider | single listener for auth changes |
| Playback queue, position, speed, sleep | `libs/playback` provider | one persistent `<audio>` element; progress saved on lifecycle events |
| Theme | localStorage + document dataset | `audiobooks-theme` key |
| Local UI (open sheet, input draft) | component | never global |

## 4. Interface Definition

### UI boundaries
- **App shell:** sidebar (desktop), topbar, main content, persistent player column when playing, mobile mini player + bottom nav.
- **Catalogue:** `HomePage → HeroCarousel / ContinueShelf / BookShelf / AlbumShelf`; `ExplorePage → SearchField + GenreChips + BookGrid`; `BookPage → BookHero + ChapterList + BookmarkList`.
- **Player:** `PlayerPanel` (desktop), `MiniPlayer` (mobile), `NowPlayingPage`, `QueuePanel`, `SleepTimerControl`, `Waveform`.
- **Design system primitives:** `Button`, `Sheet`, `Slider`, `Switch`, `Skeleton`, `CoverArt`, `cn`.
- **Contract example:** `BookCard({ book, onPlay })`; `BookGrid({ books, layout, onPlay })`; `HeroCarousel({ books, playingId, onPlay })`.

### API contract
- `libs/api/books.ts`: `fetchBooks`, `fetchBook(slug)`, `fetchChapters(bookId)`.
- `libs/api/albums.ts`: `fetchAlbums`, `fetchAlbum(slug)`, `fetchGenres`, `fetchFeaturedBook`.
- `libs/api/library.ts`: progress/favorites/bookmarks queries + mutations (`saveProgress`, `toggleFavorite`, `addBookmark`, `deleteBookmark`, `recordPlay`).
- `libs/api/profile.ts`: `fetchProfile`, `updatePlaybackSpeed`.
- `libs/api/storage.ts`: `createSignedAudioUrl`, `coverUrl`.
- `features/player/player-actions.ts`: `playChapters`, `playBook`, `playBookBySlug` (guards auth, maps book/chapters to queue items).

### States and feedback
Every data surface has loading, empty and error states. Player surfaces show loading/retry and preserve a readable error. Sheets and dialogs trap focus and close with Escape. Reduced-motion disables entrance/transition animations.

## 5. Optimizations and deep dives

### Performance
- Route-level lazy loading for non-home pages; home stays eager for first paint.
- Design tokens and primitives are CSS/Tailwind only; no runtime CSS-in-JS.
- Cover images lazy-load and reserve aspect ratio; skeletons prevent layout shift.
- Signed audio URLs are requested per chapter and retried once; progress writes are debounced at 10s and flushed on pause/seek/pagehide.

### Accessibility and RTL
- All controls have accessible names; icon-only buttons use `aria-label`.
- Carousel dots are buttons with `aria-current`; hero slides have slide labels.
- Timecodes render `dir="ltr"`; layout uses logical `inset-inline`/`margin-inline`.
- Touch targets are 44px minimum on mobile; inputs use 16px text to avoid iOS zoom.

### Design system direction
- Dark surface system: canvas, elevated surface, raised surface and 1px borders; coral is reserved for primary action, active state and progress.
- Desktop: persistent 236px sidebar + content canvas + 340px player column only while something is playing. Mobile: bottom nav + mini player above safe-area scrim.
- Motion: 160–320ms ease-out for state feedback; page sections rise in; no autoplaying carousels.
- Arabic typography: Alexandria for display, IBM Plex Sans Arabic for UI; display headings use `text-wrap: balance`.

### Known trade-offs / follow-ups
- Playback must be manually verified on physical iOS Safari and Android Chrome; headless Chromium does not load audio reliably.
- Offline audio downloads are out of scope for this iteration; only the app shell is cached.
- Route bundle still contains shared React/Supabase code; further splitting is a follow-up once the architecture is stable.
