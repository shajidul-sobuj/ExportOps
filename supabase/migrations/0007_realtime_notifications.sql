-- 0007_realtime_notifications.sql
-- Enables Supabase Realtime (postgres_changes) publication across all core
-- operational, compliance, billing, and notification tables so workspaces stay
-- synchronized live across open browser sessions.

do $$
declare
  tbl text;
  realtime_tables text[] := array[
    'alerts',
    'shipments',
    'documents',
    'discrepancies',
    'lcs',
    'bond_entries',
    'bond_utilizations',
    'billing_invoices',
    'plan_requests',
    'audit_log',
    'companies',
    'memberships'
  ];
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array realtime_tables loop
      if to_regclass(format('public.%I', tbl)) is not null then
        execute format('alter table public.%I replica identity full', tbl);
        if not exists (
          select 1
          from pg_publication_tables
          where pubname = 'supabase_realtime'
            and schemaname = 'public'
            and tablename = tbl
        ) then
          execute format('alter publication supabase_realtime add table public.%I', tbl);
        end if;
      end if;
    end loop;
  end if;
end $$;

-- Index to accelerate live notification feeds ordered by newest first
create index if not exists idx_alerts_company_created
  on public.alerts (company_id, created_at desc);
