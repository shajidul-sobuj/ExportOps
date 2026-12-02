insert into storage.buckets (id, name, public) values ('documents','documents', false)
on conflict (id) do nothing;

create policy docs_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and is_member((split_part(name,'/',1))::uuid));
create policy docs_write on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and is_member((split_part(name,'/',1))::uuid));
create policy docs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and has_role((split_part(name,'/',1))::uuid, array['owner','admin']::member_role[]));
