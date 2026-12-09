-- Players' own stickers for the journal's cover. Paths are <user id>/<uuid>.webp;
-- public to read (a cover shows them to whoever sees it), each player writes,
-- lists and deletes only their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stickers', 'stickers', true, 2097152, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;

create policy "stickers: own folder can be listed"
on storage.objects for select to authenticated
using (bucket_id = 'stickers' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "stickers: upload to own folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'stickers' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "stickers: delete from own folder"
on storage.objects for delete to authenticated
using (bucket_id = 'stickers' and (storage.foldername(name))[1] = (select auth.uid())::text);
