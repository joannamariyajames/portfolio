-- One private bucket. Visitors get an image only while published content uses it.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 8388608, array['image/webp', 'image/jpeg', 'image/png', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function public.is_public_media(object_name text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select
    exists (select 1 from public.profiles p
            where p.portrait_path = object_name or p.gallery @> jsonb_build_array(jsonb_build_object('path', object_name)))
    or exists (select 1 from public.projects p
            where p.published and (p.cover_path = object_name or p.gallery @> jsonb_build_array(jsonb_build_object('path', object_name))))
    or exists (select 1 from public.timeline_entries t where t.published and t.image_path = object_name)
    or exists (select 1 from public.hobbies h
            where h.published and h.photos @> jsonb_build_array(jsonb_build_object('path', object_name)));
$$;

revoke all on function public.is_public_media(text) from public;
grant execute on function public.is_public_media(text) to anon, authenticated;

create policy "Public reads media used by published content" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'media' and public.is_public_media(name));

create policy "Admins read all media" on storage.objects
  for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));

create policy "Admins upload media" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (select public.is_admin())
    and name ~ '^(projects|timeline|hobbies|profile)/[0-9a-f-]{36}\.(webp|jpg|png|avif)$'
  );

create policy "Admins replace media" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin()))
  with check (bucket_id = 'media' and (select public.is_admin()));

create policy "Admins delete media" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
