# Architecture

## Shape

Standard **feature-based React** structure with one Tailwind entry and shadcn primitives. No `libs/` or `shared/` layers: feature code stays in features; only generic UI primitives and app-wide data utilities live at the root.

```
src/
  app/
    router.tsx                 route tree and lazy route entry points
  components/
    ui/                        shadcn primitives (Tailwind only)
    artwork/cover-art.tsx      generic cover artwork component
    book-card.tsx              reusable book card + BookGrid
    states.tsx                 loading/error/empty states
    index.ts
  features/
    shell/                     app shell, sidebar, topbar search, mobile navigation
    catalog/                   home, explore, book and album pages
    player/                    playback provider, actions, player panel, mini player, now playing
    library/                   continue listening, favorites, bookmarks
    auth/                      auth provider and sign-in screen
    admin/                     admin pages and media workflow
  services/
    api/                       Supabase client + all data access by concept
  types/
    index.ts                   shared entity models
  utils/
    format.ts, normalize-arabic.ts, cn.ts
  index.css                    the only CSS file: Tailwind + tokens + base layer
  main.tsx
```

### Boundaries

| Module | May import | Must not import |
| --- | --- | --- |
| `components/ui` | other UI primitives, `utils/cn` | features, services, app, types |
| `components/*` | `components/ui`, `types`, `utils` | features, services, app |
| `services/api` | `types`, other services | components, features, app |
| `types` | nothing app-specific | components, services, features, app |
| `utils` | types only | components, services, features, app |
| `features/*` | `components/*`, `services/*`, `types`, `utils`, other features through `features/<name>/index.ts` | deep paths of another feature, `app/*` |
| `app/*` | all of the above | — |

`scripts/check-architecture.mjs` enforces these rules, rejects `libs/`/`shared/`/`shared-features/`, enforces kebab-case filenames and ensures only `src/index.css` is a CSS file. It runs in `npm run arch:check` and `npm run verify`.

### Styling rules

- **Tailwind utility classes only in components.** No feature CSS files, no `<style>`, no custom class-name systems.
- **shadcn primitives** live in `src/components/ui` and are used for buttons, inputs, cards, badges, sheets, sliders, switches and states.
- Tokens live as CSS variables in `src/index.css`; Tailwind maps them to utilities:
  `bg-background`, `bg-card`, `bg-surface`, `bg-surface-raised`, `text-foreground`,
  `text-muted-foreground`, `text-accent-text`, `border-border`, `bg-primary`,
  `text-primary-foreground`, `font-display`, `rounded-[var(--radius-md)]`.
- RTL uses logical utilities: `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`.
- Mobile-first: `max-md` utilities handle the 390px layout; desktop uses `md:`/`lg:` and the expanded RTL sidebar.

### Feature growth

Features start flat; when one grows, add internal modules inside it with their own `index.ts` rather than creating new top-level features or splitting by file type. Cross-feature reuse goes into `components/` when it is generic presentation, or `utils`/`services` when it is a pure utility/data concern.

### Naming

- Files and folders: `kebab-case`.
- Components/types: `PascalCase`; functions/hooks: `camelCase`.
- Named exports; feature public entry is `features/<name>/index.ts`.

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

Non-home routes are lazy loaded; home stays eager for first paint. See [RADIO.md](RADIO.md) for the design record.

## Data model

Migrations live in `supabase/migrations/`:

- `profiles`, `books`, `chapters`, `authors`, `narrators`, `genres`, `book_genres`.
- `albums`, `album_books`, `favorites`, `bookmarks`, `progress`, `play_events`, `featured`.
- `covers` bucket is public; `audio` bucket is private and served through short-lived signed URLs.
- RLS: published catalogue is public; drafts and catalogue writes require an admin profile;
  personal library rows are always scoped to `auth.uid()`.
- A trigger creates a listener profile when an Auth user is created.

## Player

`features/player/player-provider.tsx` owns one persistent `<audio>` element above the router. It handles queue, shuffle, repeat, signed-URL loading with retry, progress persistence, Media Session, keyboard shortcuts, speed and sleep timer.

The player UI is split into `player-panel.tsx` (desktop column), `mini-player.tsx` (mobile floating bar), `now-playing-page.tsx` (immersive page), `queue-panel.tsx`, `sleep-timer-control.tsx` and `waveform.tsx`.

## Deployment

- Vercel builds `npm run build` and serves `dist`; `vercel.json` rewrites SPA routes.
- Required Vercel env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

## Known limits

- Audio playback should be verified on a physical iOS/Android browser; headless Chromium does not load media reliably.
- Offline audio downloads are not part of v1; only the app shell is cached.
