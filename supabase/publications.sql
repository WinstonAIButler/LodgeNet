-- LodgeNet Publications tab (assets/publications.js): each lodge's flyers, brochures and other PDFs.
-- Paste into the Supabase SQL editor and Run, after schema.sql. Safe to run again. (Applied 2026-12-19.)
--
-- Files live in the private Storage bucket "publications" under <lodge id>/<file name>. Anyone on the lodge's dashboard
-- (lodge_members) can open them; only its officers and the account owner can add, replace or delete them.

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('publications','publications',false,26214400,array['application/pdf','image/png','image/jpeg','text/plain'])
on conflict (id) do nothing;

drop policy if exists "publications read" on storage.objects;
drop policy if exists "publications add" on storage.objects;
drop policy if exists "publications change" on storage.objects;
drop policy if exists "publications remove" on storage.objects;

create policy "publications read" on storage.objects for select to authenticated
  using (bucket_id='publications' and exists(select 1 from public.lodge_members m
    where m.lodge_id::text=(storage.foldername(name))[1] and m.user_id=auth.uid()));
create policy "publications add" on storage.objects for insert to authenticated
  with check (bucket_id='publications' and exists(select 1 from public.lodge_members m
    where m.lodge_id::text=(storage.foldername(name))[1] and m.user_id=auth.uid() and m.role in ('owner','officer')));
create policy "publications change" on storage.objects for update to authenticated
  using (bucket_id='publications' and exists(select 1 from public.lodge_members m
    where m.lodge_id::text=(storage.foldername(name))[1] and m.user_id=auth.uid() and m.role in ('owner','officer')));
create policy "publications remove" on storage.objects for delete to authenticated
  using (bucket_id='publications' and exists(select 1 from public.lodge_members m
    where m.lodge_id::text=(storage.foldername(name))[1] and m.user_id=auth.uid() and m.role in ('owner','officer')));
