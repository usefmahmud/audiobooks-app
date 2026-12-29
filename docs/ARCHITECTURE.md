# Architecture

## Shape

The app is a **feature-based frontend with three shared libraries**. Features own user-facing capability code: UI, local hooks and feature state. Libraries own only cross-cutting foundations.

```
src/
  app/
    router.tsx                 route tree and lazy route entry points
  features/
    shell/                     app shell, sidebar, topbar, mobile navigation
    catalog/                   home, explore, book and album pages
    player/                    playback provider, actions, player panel, mini player, now playing
    library/                   continue listening, favorites, bookmarks
    auth/                      auth provider and sign-in screen
    admin/                     admin pages and media workflow
  shared-features/
    catalog-ui/                reusable catalogue presentation (cover, book card, states)
  libs/
    ui/                        design tokens, shadcn primitives, cn
      components/
      styles/
      lib/
    api/                       Supabase client and all data access, grouped by concept
    domain/                    entity types, formatting, search rules and pure tests
```

### Dependency rules

| Module | May import | Must not import |
| --- | --- | --- |
| `libs/ui` | `libs/ui` | features, API, domain |
| `libs/domain` | `libs/domain` | UI, API, features |
| `libs/api` | `libs/api`, `libs/domain` | UI, features |
| `shared-features/*` | `libs/*` | `features/*`, `app/*` |
| `features/*` | `libs/*`, `shared-features/*`, other features through their `index.ts` public entry | deep paths of another feature, `app/*` |
| `app/*` | all of the above | — |

`npm run arch:check` enforces these rules and also rejects any non-kebab-case source filename. It runs as part of `npm run verify`.

### Feature growth

A feature starts flat. When it grows, add internal modules inside it, each with its own `index.ts` public surface (for example `features/player/now-playing/`, `features/player/queue/`). Do not create a new top-level feature for an internal part, and do not deep-import another feature's modules.

Cross-feature capabilities used by two or more features go into `shared-features/` when they are UI compositions, or into `libs/` when they are pure design-system, API or domain concerns.

### Naming

- Files and folders: `kebab-case` (`player-provider.tsx`, `normalize-arabic.test.ts`).
- Components/types: `PascalCase`; functions/hooks: `camelCase`.
- Feature public entries: `features/<name>/index.ts`.
- No default exports for app modules; named exports keep refactors visible.

## Routes

| Route | Screen |
| --- | --- |
| `/` | Home |
| `/explore` | Search and genre filter |
| `/books/$slug` | Book details, chapters, favorites, bookmarks |
| `/albums/$slug` | Ordered album books and play all |
| `/library` | Continue listening, favorites, bookmarks |
| `/now-playing` | Full player with waveform and queue |
| `/signin` | Google OAuth and email magic link |
| `/admin` | Admin overview and management routes |

Non-home routes are lazy loaded. Home stays eager for first paint. See [RADIO.md](RADIO.md) for the full requirements, data ownership, interface and optimization record.

## Data model

Migrations live in `supabase/migrations/`:

- `profiles`, `books`, `chapters`, `authors`, `narrators`, `genres`, `book_genres`.
- `albums`, `album_books`, `favorites`, `bookmarks`, `progress`, `play_events`, `featured`.
- `covers` bucket is public; `audio` bucket is private and served through short-lived signed URLs.
- RLS: published catalogue is public; drafts and catalogue writes require an admin profile;
  personal library rows are always scoped to `auth.uid()`. Admin checks use a security-definer
  `is_admin()` helper so UI hiding is not the only enforcement.
- A trigger creates a listener profile when an Auth user is created.

## Player

`features/player/player-provider.tsx` owns one persistent `<audio>` element above the router, so navigation does not interrupt playback. It handles:

- queue, shuffle (restores the original order when turned off), repeat off/queue/chapter
- signed URL loading per chapter with one retry, queue add next/last, remove, reorder and jump
- progress saves every 10 seconds and on pause, seek, pagehide, chapter change and tab hide
- Media Session metadata/actions, keyboard space/arrow controls, speed persistence
- sleep timer and bookmarks from the Now Playing screen

## Design system

Tokens live in `libs/ui/styles/tokens.css`; Tailwind v4 maps them in `libs/ui/styles/tailwind.css`; base reset/motion is in `libs/ui/styles/global.css`. Primitives live in `libs/ui/components` and are exported from `libs/ui/index.ts`. The shell and page CSS consume the same tokens so the visual language stays consistent across web and mobile.

## Deployment

- Vercel builds `npm run build` and serves `dist`; `vercel.json` rewrites SPA routes to `index.html`.
- Required Vercel environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- The anon key is publishable but is still kept in environment settings, never committed.

## Known limits

- Audio storage and playback should be verified in a real browser/device; the headless development browser did not load media elements.
- Offline audio downloads are not part of v1; only the app shell is cached.
- Google OAuth requires the configured Google client in Supabase Auth.
