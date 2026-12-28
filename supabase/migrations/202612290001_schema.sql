-- Core audiobook catalogue schema.
-- Run order: 001_schema -> 002_rls -> 003_storage.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  avatar_url text,
  role text not null default 'listener' check (role in ('listener', 'admin')),
  playback_speed numeric(3, 2) not null default 1
    check (playback_speed between 0.75 and 2),
  created_at timestamptz not null default now()
);

create table if not exists public.authors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.narrators (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.genres (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  cover_path text,
  author_id uuid references public.authors (id) on delete set null,
  narrator_id uuid references public.narrators (id) on delete set null,
  language text not null default 'ar',
  status text not null default 'draft' check (status in ('draft', 'published')),
  rights_note text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete cascade,
  title text not null,
  position integer not null check (position >= 1),
  audio_path text not null,
  duration_sec integer check (duration_sec is null or duration_sec >= 0),
  peaks jsonb,
  created_at timestamptz not null default now()
);

create index if not exists chapters_book_position_idx
  on public.chapters (book_id, position);

create table if not exists public.book_genres (
  book_id uuid not null references public.books (id) on delete cascade,
  genre_id uuid not null references public.genres (id) on delete cascade,
  primary key (book_id, genre_id)
);

create table if not exists public.albums (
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

create table if not exists public.album_books (
  album_id uuid not null references public.albums (id) on delete cascade,
  book_id uuid not null references public.books (id) on delete cascade,
  position integer not null check (position >= 1),
  primary key (album_id, book_id)
);

create table if not exists public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  book_id uuid not null references public.books (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  position_sec numeric(10, 2) not null check (position_sec >= 0),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists bookmarks_user_created_idx
  on public.bookmarks (user_id, created_at desc);

create table if not exists public.progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  position_sec numeric(10, 2) not null default 0 check (position_sec >= 0),
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, chapter_id)
);

create index if not exists progress_user_updated_idx
  on public.progress (user_id, updated_at desc);

create table if not exists public.play_events (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  started_at timestamptz not null default now()
);

create index if not exists play_events_started_idx
  on public.play_events (started_at desc);

create table if not exists public.featured (
  id uuid primary key default gen_random_uuid(),
  book_id uuid references public.books (id) on delete cascade,
  album_id uuid references public.albums (id) on delete cascade,
  position integer not null default 1,
  constraint featured_one_target check (
    (book_id is not null)::int + (album_id is not null)::int = 1
  )
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists books_set_updated_at on public.books;
create trigger books_set_updated_at
before update on public.books
for each row execute function public.set_updated_at();

drop trigger if exists albums_set_updated_at on public.albums;
create trigger albums_set_updated_at
before update on public.albums
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, avatar_url)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
