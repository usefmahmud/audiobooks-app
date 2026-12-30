create or replace function public.admin_user_directory()
returns table (
  id uuid,
  email text,
  name text,
  role text,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, u.email::text, p.name, p.role, p.created_at, u.last_sign_in_at
  from public.profiles p
  left join auth.users u on u.id = p.id
  where public.is_admin()
  order by u.last_sign_in_at desc nulls last, p.created_at desc;
$$;

revoke all on function public.admin_user_directory() from public;
grant execute on function public.admin_user_directory() to authenticated;

drop policy if exists "progress_admin_read" on public.progress;
create policy "progress_admin_read" on public.progress
for select to authenticated using (public.is_admin());

drop policy if exists "favorites_admin_read" on public.favorites;
create policy "favorites_admin_read" on public.favorites
for select to authenticated using (public.is_admin());

drop policy if exists "bookmarks_admin_read" on public.bookmarks;
create policy "bookmarks_admin_read" on public.bookmarks
for select to authenticated using (public.is_admin());

drop policy if exists "push_subscriptions_admin_read" on public.push_subscriptions;
create policy "push_subscriptions_admin_read" on public.push_subscriptions
for select to authenticated using (public.is_admin());

drop policy if exists "notification_preferences_admin_read" on public.notification_preferences;
create policy "notification_preferences_admin_read" on public.notification_preferences
for select to authenticated using (public.is_admin());
