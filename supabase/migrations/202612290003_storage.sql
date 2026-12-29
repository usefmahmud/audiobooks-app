-- Storage buckets and object policies.

insert into storage.buckets (id, name, public)
values ('covers', 'covers', true), ('audio', 'audio', false)
on conflict (id) do update set public = excluded.public;

drop policy if exists "covers_public_read" on storage.objects;
create policy "covers_public_read" on storage.objects
for select using (bucket_id = 'covers');

drop policy if exists "audio_authenticated_read" on storage.objects;
create policy "audio_authenticated_read" on storage.objects
for select to authenticated using (bucket_id = 'audio');

drop policy if exists "media_admin_write" on storage.objects;
create policy "media_admin_write" on storage.objects
for all to authenticated
using (bucket_id in ('covers', 'audio') and public.is_admin())
with check (bucket_id in ('covers', 'audio') and public.is_admin());

grant select on storage.objects to anon, authenticated;
grant insert, update, delete on storage.objects to authenticated;
