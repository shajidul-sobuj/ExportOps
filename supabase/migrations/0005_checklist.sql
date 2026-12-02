-- Day 4 & Section 7.5 / 15.2 additions: manual checklist on shipments & terms acceptance on profiles
alter table public.shipments
  add column if not exists manual_checklist jsonb not null default '{}';

alter table public.profiles
  add column if not exists terms_accepted_at timestamptz;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, terms_accepted_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'terms_accepted_at', '')::timestamptz
  );
  return new;
end $$;
