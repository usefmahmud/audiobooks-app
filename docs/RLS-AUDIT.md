# RLS & storage audit

Date: 2026-12-30
Scope: Supabase project `ojqrizlyfrbrnjxrewvk` — public schema policies in `supabase/migrations/202612290002_rls.sql`, `202612290004_series.sql`, and storage policies in `202612290003_storage.sql`.

## Method

1. Reviewed every `create policy` and `grant` in the migrations.
2. Ran anonymous REST checks with `SUPABASE_ANON_KEY`:

```bash
set -a; . ~/.hermes/secrets/audiobooks-supabase.env; set +a
node scripts/check-rls.mjs
```

Result: **15/15 passed** (published content readable; drafts/private tables blocked; anon writes rejected; private audio signing rejected).

## Access matrix

| Resource | anon | authenticated | admin |
|---|---|---|---|
| authors / narrators / genres / book_genres / featured | read | read | read + write |
| books / chapters / albums / album_books / series / book_series | read published only | read published only | read all + write |
| profiles | no SELECT grant -> empty | own row read/update; role cannot be changed | read all |
| favorites / bookmarks / progress | no rows / denied | own rows only (`user_id = auth.uid()`) | own only (admin check not added) |
| play_events | denied (no anon grant) | insert/select own rows | select own or admin |
| storage `covers` bucket | public read | public read | write |
| storage `audio` bucket | denied | read-only via policies; signing requires authenticated user | write |

## Policies verified

- `is_admin()` / `current_user_role()` are `security definer` with `set search_path = public` and only execute grants to `anon, authenticated` (not write).
- `profiles_update_own` keeps `role = public.current_user_role()` in `with check`, so a listener cannot promote themselves to admin.
- `play_events` is insert/select only — no update/delete grant or policy (event log stays append-only).
- Storage `audio` bucket is private (`public = false`); `audio_authenticated_read` requires `authenticated`; `media_admin_write` requires `is_admin()`.
- Public catalogue policies check `status = 'published'` for books/albums/series; child tables (`chapters`, `album_books`, `book_series`) check parent status.

## Residual notes / follow-ups

- Cover images are intentionally public when the object path is known (public bucket). Do not put private files in `covers`.
- No Edge Functions/API routes in the repo use the service-role key; keep it server-only if any are added.
- GitHub Actions CI now runs `npm run verify` and `node scripts/check-rls.mjs` (`.github/workflows/ci.yml`). The RLS step skips if repo secrets `SUPABASE_URL` / `SUPABASE_ANON_KEY` are not configured; add them in GitHub → Settings → Secrets to enforce it on PRs.
- Auth rate limiting / captcha settings live in the Supabase dashboard and need a periodic manual check (not versioned in migrations).
- Re-run this doc when adding any new table or storage bucket.
