# Audiobooks App — أصداء

Arabic-first audiobook platform built with TanStack Router, React 19, Vite and Supabase.

**Live:** https://asdaa-books.pages.dev

> Built end-to-end by **Mueen (Ma'en)**, Yousef's personal assistant — architecture, design system, frontend, backend integration, admin dashboard, PWA, testing and deployment.

## Documentation

- [Product requirements](docs/BRD.md)
- [Architecture](docs/ARCHITECTURE.md)
- [RADIO system design](docs/RADIO.md)
- [Design tokens](docs/DESIGN-TOKENS.md)
- [Mobile app refactor plan](docs/MOBILE-APP.md)

## Features

- Arabic RTL catalogue: featured home, search and genre filters, book and album pages.
- Custom persistent player: queue, shuffle, repeat, speed, seek, skip, Media Session,
  keyboard shortcuts, signed audio URLs and cross-device progress.
- Library: continue listening, favorites, bookmarks.
- Auth: Google OAuth when configured in Supabase, plus email magic-link fallback.
- Admin dashboard: overview, books CRUD, cover upload, multi-file chapter upload,
  rename/reorder/delete chapters, albums and taxonomy.
- Dark and light themes using the supplied design tokens.

## Deployment

- Production: https://asdaa-books.pages.dev (Cloudflare Pages project `asdaa-books`)
- Deployment notes: [docs/CLOUDFLARE-PAGES.md](docs/CLOUDFLARE-PAGES.md)

## Development

```bash
npm install
npm run dev       # Vite on http://127.0.0.1:5173
npm test          # unit tests
npm run typecheck
npm run arch:check
npm run build
npm run verify    # arch + typecheck + tests + build
```

Copy `.env.example` to `.env` and fill:

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable anon key>
```

Never commit `.env` or service-role keys.

## Supabase

The project uses the migrations in `supabase/migrations/`:

1. `202612290001_schema.sql`
2. `202612290002_rls.sql`
3. `202612290003_storage.sql`

Seed the sample catalogue locally with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
set in the shell (service role is only for server-side seeding):

```bash
node scripts/seed.mjs
```

To make a user admin, set `profiles.role = 'admin'` for that user.

## Deployment

`vercel.json` builds with `npm run build` and serves `dist` with SPA rewrites. Set
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Vercel project environment.
