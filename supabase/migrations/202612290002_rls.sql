-- Row Level Security for the audiobook platform.

alter table public.profiles enable row level security;
alter table public.authors enable row level security;
alter table public.narrators enable row level security;
alter table public.genres enable row level security;
alter table public.books enable row level security;
alter table public.chapters enable row level security;
alter table public.book_genres enable row level security;
alter table public.albums enable row level security;
alter table public.album_books enable row level security;
alter table public.favorites enable row level security;
alter table public.bookmarks enable row level security;
alter table public.progress enable row level security;
alter table public.play_events enable row level security;
alter table public.featured enable row level security;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

-- Profiles: own row readable/editable; admins can read all; role changes blocked.
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
on public.profiles for select
to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid() and role = public.current_user_role());

-- Public taxonomy is readable by anyone, writable by admins.
drop policy if exists "taxonomy_admin_write" on public.authors;
create policy "taxonomy_admin_write" on public.authors
for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "narrators_admin_write" on public.narrators;
create policy "narrators_admin_write" on public.narrators
for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "genres_admin_write" on public.genres;
create policy "genres_admin_write" on public.genres
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "authors_read" on public.authors;
create policy "authors_read" on public.authors for select using (true);
drop policy if exists "narrators_read" on public.narrators;
create policy "narrators_read" on public.narrators for select using (true);
drop policy if exists "genres_read" on public.genres;
create policy "genres_read" on public.genres for select using (true);

-- Catalogue: published rows are public; drafts and writes are admin-only.
drop policy if exists "books_read_published_or_admin" on public.books;
create policy "books_read_published_or_admin" on public.books
for select using (status = 'published' or public.is_admin());
drop policy if exists "books_admin_write" on public.books;
create policy "books_admin_write" on public.books
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "chapters_read_published_or_admin" on public.chapters;
create policy "chapters_read_published_or_admin" on public.chapters
for select using (
  public.is_admin()
  or exists (
    select 1 from public.books b
    where b.id = chapters.book_id and b.status = 'published'
  )
);
drop policy if exists "chapters_admin_write" on public.chapters;
create policy "chapters_admin_write" on public.chapters
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "book_genres_read" on public.book_genres;
create policy "book_genres_read" on public.book_genres for select using (true);
drop policy if exists "book_genres_admin_write" on public.book_genres;
create policy "book_genres_admin_write" on public.book_genres
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "albums_read_published_or_admin" on public.albums;
create policy "albums_read_published_or_admin" on public.albums
for select using (status = 'published' or public.is_admin());
drop policy if exists "albums_admin_write" on public.albums;
create policy "albums_admin_write" on public.albums
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "album_books_read" on public.album_books;
create policy "album_books_read" on public.album_books for select using (
  public.is_admin()
  or exists (
    select 1 from public.albums a
    where a.id = album_books.album_id and a.status = 'published'
  )
);
drop policy if exists "album_books_admin_write" on public.album_books;
create policy "album_books_admin_write" on public.album_books
for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Personal library: always owned by the signed-in user.
drop policy if exists "favorites_own" on public.favorites;
create policy "favorites_own" on public.favorites
for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "bookmarks_own" on public.bookmarks;
create policy "bookmarks_own" on public.bookmarks
for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "progress_own" on public.progress;
create policy "progress_own" on public.progress
for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "play_events_insert_own" on public.play_events;
create policy "play_events_insert_own" on public.play_events
for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "play_events_select_own_or_admin" on public.play_events;
create policy "play_events_select_own_or_admin" on public.play_events
for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Featured slots are public to read, admin to change.
drop policy if exists "featured_read" on public.featured;
create policy "featured_read" on public.featured for select using (true);
drop policy if exists "featured_admin_write" on public.featured;
create policy "featured_admin_write" on public.featured
for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.authors, public.narrators, public.genres,
  public.books, public.chapters, public.book_genres, public.albums,
  public.album_books, public.favorites, public.bookmarks, public.progress,
  public.featured to anon, authenticated;
grant insert, update, delete on public.favorites, public.bookmarks, public.progress
  to authenticated;
grant insert on public.play_events to authenticated;
grant select on public.play_events to authenticated;
grant update on public.profiles to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.current_user_role() to anon, authenticated;
