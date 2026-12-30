create table if not exists public.release_notification_queue (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete cascade,
  dedupe_key text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  error text,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (book_id, dedupe_key)
);

alter table public.release_notification_queue enable row level security;

drop policy if exists "release_notification_queue_admin" on public.release_notification_queue;
create policy "release_notification_queue_admin" on public.release_notification_queue
for all to authenticated
using (public.is_admin())
with check (public.is_admin());

grant select, insert, update, delete on public.release_notification_queue to authenticated;
