-- Ordered series/collections for discovery.
create table if not exists public.series (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  cover_path text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.book_series (
  series_id uuid not null references public.series (id) on delete cascade,
  book_id uuid not null references public.books (id) on delete cascade,
  position integer not null check (position >= 1),
  primary key (series_id, book_id)
);

create index if not exists book_series_series_position_idx
  on public.book_series (series_id, position);

alter table public.series enable row level security;
alter table public.book_series enable row level security;

drop trigger if exists series_set_updated_at on public.series;
create trigger series_set_updated_at
before update on public.series
for each row execute function public.set_updated_at();

drop policy if exists "series_read_published_or_admin" on public.series;
create policy "series_read_published_or_admin" on public.series
for select using (status = 'published' or public.is_admin());
drop policy if exists "series_admin_write" on public.series;
create policy "series_admin_write" on public.series
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "book_series_read" on public.book_series;
create policy "book_series_read" on public.book_series for select using (
  public.is_admin()
  or exists (
    select 1 from public.series s
    where s.id = book_series.series_id and s.status = 'published'
  )
);
drop policy if exists "book_series_admin_write" on public.book_series;
create policy "book_series_admin_write" on public.book_series
for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.series, public.book_series to anon, authenticated;
grant insert, update, delete on public.series, public.book_series to authenticated;
