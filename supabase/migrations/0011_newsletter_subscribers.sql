-- 0011_newsletter_subscribers.sql
-- Platform-level newsletter subscriber state for double opt-in and suppression.
-- Not tenant-scoped: only the web server (service role via web/lib/supabase/admin.ts)
-- reads or writes this table.

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'unsubscribed')),
  locale text,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz
);

create index if not exists idx_newsletter_subscribers_status
  on public.newsletter_subscribers (status);

-- Platform table (not tenant): RLS on with no policies for anon/authenticated;
-- the service role bypasses RLS.
alter table public.newsletter_subscribers enable row level security;
