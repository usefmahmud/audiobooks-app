# Architecture

## App

- React 19 + Vite + TypeScript, Arabic RTL.
- TanStack Router (code-based route tree) and TanStack Query.
- Supabase JS client for Auth, Postgres/PostgREST, Storage.
- Design tokens in `src/styles.css`; page styles are split by feature.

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

`src/lib/player.tsx` owns one persistent `<audio>` element above the router, so navigation does
not interrupt playback. It handles:

- queue, shuffle (restores the original order when turned off), repeat off/queue/chapter
- signed URL loading per chapter, queue add next/last, remove, reorder and jump
- progress saves every 10 seconds and on pause, seek, chapter change and tab hide
- Media Session metadata/actions, keyboard space/arrow controls, speed persistence
- bookmarks from the Now Playing screen

## Admin

`/admin` is gated by the profile role in the UI and by RLS in the database. It includes overview
counts, books CRUD, cover upload, multi-file chapter upload with duration detection and retry,
chapter rename/reorder/delete, album editor with ordered books, and taxonomy management.

## Deployment

- Vercel builds `npm run build` and serves `dist`; `vercel.json` rewrites SPA routes to `index.html`.
- Required Vercel environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- The anon key is publishable but is still kept in environment settings, never committed.
- Supabase Auth redirect URLs must include the deployed origin and `/auth` callback path if one is added.

## Known limits

- Google OAuth needs a Google OAuth client configured in Supabase Auth.
- Audio storage and playback should be verified in a real browser; the headless test browser used
  during development did not load media elements.
- The sample catalogue is seeded for development and uses short generated audio clips.
