# ExportOps — Implementation Note

**Version 1.0 · 29 Nov 2026 · Build window 30 Nov – 13 Dec 2026 · For the developer building with Antigravity**

> Companion to the *ExportOps — Concept Note*. Build exactly what is written here. Anything marked **[FILL: …]** is a value the team supplies (keys, URLs, names, prices). If something is in neither document, choose the simplest option and record it in `docs/DECISIONS.md` rather than inventing scope. **P0** = must ship by 13 Dec. **P1** = only if P0 is done.

---

## 0. Working method with Antigravity

1. Create one repository `exportops` with this layout:

```
exportops/
  AGENTS.md                  # rules for the AI agent (see below)
  docs/
    CONCEPT.md               # the Concept Note
    IMPLEMENTATION.md        # this document
    DECISIONS.md             # running log of choices you make
    bakeoff/ExportOps_Extraction_Bakeoff.xlsx
  supabase/migrations/       # SQL migrations (section 4)
  web/                       # Next.js app (Vercel)
  worker/                    # Python FastAPI service (OCR + AI + rules)
    schemas/extraction_schemas.json     # source of truth for AI output
    reference/bakeoff_runner.py         # working Gemini + OCR code to port
```

2. Copy these supplied files into the repo: `extraction_schemas.json`, `bakeoff_runner.py`, `requirements.txt`, and the bake-off workbook. The runner already contains working code for page rendering, Tesseract OCR, OCR.space, Gemini structured output with retries, and the Bengali-aware prompt. **Port it, do not rewrite it from scratch.**
3. Put this in `AGENTS.md` and also in Antigravity's workspace rules (check Antigravity's current settings for where rules and workflows are configured):
   - Read `docs/IMPLEMENTATION.md` before every task.
   - Follow its database schema, rule catalogue, folder layout and API contracts exactly.
   - Never commit secrets. Keep `.env.example` current.
   - Every discrepancy rule and every API route needs a test.
   - Ask a question instead of guessing when something is ambiguous.
   - Small commits, one per milestone step.
4. Work through the milestones in section 16 in order. Each has a ready-to-paste prompt. After each milestone: run tests, run the app, click through the new feature, then commit.
5. Conventions: TypeScript strict mode; Python 3.12 with type hints; UTF-8 everywhere; dates stored as ISO `date`/`timestamptz`; money stored as `numeric(18,2)`; all user-facing times shown in Asia/Dhaka.

---

## 1. Definition of done (13 Dec 2026)

A stranger can, without help: sign up, create a company, upload an LC (English or Bengali, PDF or phone photo), review and confirm it, create a shipment linked to that LC, upload an invoice and a packing list, see discrepancies, fix them, see LC balance and deadlines on the dashboard, and receive an alert email. Their data is invisible to other companies. Failures show a clear message and can be retried. There is a pricing page with a manual upgrade request, legal pages, a production domain, error monitoring and uptime checks.

### P0 (must ship)

1. Auth (email + password, magic link), company creation, roles, invites.
2. Shipments CRUD with document checklist.
3. Upload (PDF, JPG, PNG, WebP; max 10 MB; max 10 pages) to private storage.
4. Extraction worker: OCR + Gemini for invoice, packing list, LC. English + Bengali.
5. Review screen: original page beside editable form; field highlight where boxes exist; confirm action.
6. Rule engine with the full catalogue in section 8.
7. LC tracker with balance; bond / UD register with utilization.
8. Dashboard (control tower) and in-app notifications; daily email alerts.
9. Plans, limits, upgrade request, internal admin page.
10. Landing page, pricing, terms, privacy, help, onboarding with sample data.
11. Audit log, usage counters, Sentry, health endpoints, tests, seed script.

### P1 (only if P0 is done)

PDF export of a shipment summary; Bengali UI labels; CSV export of shipments; email digest per user preferences.

### Not in v1

UD / bill-of-lading auto-extraction, WhatsApp, payment gateway, ERP or bank integrations, native mobile apps, buyer portal.

---

## 2. Architecture

```
Browser (Next.js on Vercel)
   |  Supabase Auth (JWT)            |  Supabase Realtime (status updates)
   v                                 v
Supabase: Postgres + RLS + Storage (private bucket 'documents')
   ^                                 ^
   | service role                    | signed upload / download URLs
Worker (FastAPI, Docker)  <--HTTPS + X-Worker-Secret--  Next.js server routes
   |-- render pages (PyMuPDF) -> OCR (Tesseract eng+ben | OCR.space) -> Gemini (structured JSON)
   |-- locate field boxes on OCR words
   '-- rule engine (validate shipment, LC balance, alerts input)
Vercel Cron (daily) -> /api/cron/daily -> alerts + emails (Resend)
Sentry (web + worker) · Uptime monitor on /api/health and worker /health
```

**Why a separate worker:** Tesseract with Bengali data and PDF rendering need system packages, and extraction jobs can run longer than serverless limits. The worker is stateless; all state is in Supabase.

**Stack and versions:** Node 20+, Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, `@supabase/ssr`, `@supabase/supabase-js`, Zod, TanStack Query; Python 3.12, FastAPI, Uvicorn, `google-genai`, PyMuPDF, Pillow, pytesseract, requests, rapidfuzz, supabase-py (or plain HTTPS to PostgREST), pytest; Postgres 15 (Supabase).

**Pipeline mode:** the worker reads `EXTRACTION_PIPELINE` = `P1` (Gemini reads the file directly), `P2` (OCR text only), or `P3` (OCR text + page images). **[FILL: winner from the bake-off, default P3 until then]**. All three must stay implemented so the setting can be changed without code changes.

**OCR mode:** `OCR_MODE` = `tesseract` (English + Bengali, default), `ocrspace` (English only, Engine 2 does not read Bengali), `combined` (both, labelled), or `none` (only valid with P1). If P1 is chosen, still run Tesseract when `OCR_FOR_BOXES=true` to get word positions for highlighting.

---

## 3. Accounts, keys and environment

### 3.1 Accounts to create before coding (Day 0)

- **Supabase** project. Region: **[FILL: nearest to Bangladesh, for example Singapore]**.
- **Google AI Studio** key for Gemini. Enable billing on the Google Cloud project behind it before any real customer file is processed (free-tier data may be used by Google to improve products; paid tier is not).
- **Vercel** project for `web`.
- **Worker host:** **[FILL: Render | Railway | Fly.io | Google Cloud Run]** (any Docker host). Avoid a host that sleeps the service for long periods.
- **Resend** account with a verified sending domain.
- **Sentry** project (one for web, one for worker).
- **Domain** **[FILL: domain]** and **support email** **[FILL: support email]**.
- **OCR.space** key (optional) **[FILL: key]**.

### 3.2 Environment variables

**web (`web/.env.local` and Vercel env)**

- `NEXT_PUBLIC_APP_URL` — public URL. **[FILL]**
- `NEXT_PUBLIC_SUPABASE_URL` **[FILL]**
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` **[FILL]**
- `SUPABASE_SERVICE_ROLE_KEY` — server only, never sent to the browser. **[FILL]**
- `WORKER_URL` — base URL of the worker. **[FILL]**
- `WORKER_SECRET` — random 32+ char shared secret. **[FILL: generate]**
- `CRON_SECRET` — random secret for the cron route. **[FILL: generate]**
- `RESEND_API_KEY` **[FILL]**
- `EMAIL_FROM` — for example `ExportOps <alerts@yourdomain>`. **[FILL]**
- `OPS_EMAIL` — where upgrade requests go. **[FILL]**
- `ADMIN_EMAILS` — comma-separated emails allowed into `/admin`. **[FILL]**
- `NEXT_PUBLIC_SENTRY_DSN` **[FILL]**

**worker (`worker/.env` and host env)**

- `SUPABASE_URL` **[FILL]**, `SUPABASE_SERVICE_ROLE_KEY` **[FILL]**
- `WORKER_SECRET` — same value as web. **[FILL]**
- `GEMINI_API_KEY` **[FILL]**
- `GEMINI_MODEL` — confirm the current model id in AI Studio. Default `gemini-3.6-flash`. **[FILL: confirm]**
- `GEMINI_PRICE_IN_PER_M`, `GEMINI_PRICE_OUT_PER_M` — USD per 1M tokens from Google's pricing page, used only to log cost. **[FILL]**
- `EXTRACTION_PIPELINE` = `P1|P2|P3` **[FILL: bake-off winner]**
- `OCR_MODE` = `tesseract|ocrspace|combined|none` (default `tesseract`)
- `OCR_FOR_BOXES` = `true|false`
- `OCR_SPACE_API_KEY` (only if used) **[FILL]**
- `TESS_LANG` = `eng+ben`
- `SENTRY_DSN` **[FILL]**

Commit a `.env.example` with every name above and no values.

---

## 4. Database

Create these as migrations in `supabase/migrations/` (`0001_core.sql`, `0002_rls.sql`, `0003_storage.sql`, `0004_functions.sql`). Run them in order.

### 4.1 Core tables (`0001_core.sql`)

```sql
create extension if not exists pgcrypto;

create type member_role as enum ('owner','admin','member');
create type doc_type as enum ('invoice','packing_list','letter_of_credit','other');
create type doc_status as enum ('uploaded','queued','processing','needs_review','confirmed','failed');
create type severity as enum ('error','warning','info');
create type shipment_status as enum ('draft','in_progress','ready_to_ship','shipped','closed');
create type finding_status as enum ('open','acknowledged','resolved');

create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  country text not null default 'BD',
  plan text not null default 'pilot' check (plan in ('pilot','starter','growth','enterprise')),
  plan_expires_at timestamptz default (now() + interval '30 days'),
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  locale text not null default 'en',
  created_at timestamptz not null default now()
);

create table memberships (
  company_id uuid not null references companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role member_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

create table invites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  email text not null,
  role member_role not null default 'member',
  token text not null unique default encode(gen_random_bytes(24),'hex'),
  invited_by uuid references auth.users(id),
  accepted_at timestamptz,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

-- LC is created before shipments; its document FK is added after documents exist.
create table lcs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  document_id uuid,
  lc_number text not null,
  issue_date date, expiry_date date, latest_shipment_date date,
  presentation_days int,
  applicant_name text, beneficiary_name text,
  issuing_bank text, advising_bank text,
  currency text, amount numeric(18,2),
  tol_plus numeric(5,2) not null default 0,
  tol_minus numeric(5,2) not null default 0,
  partial_allowed boolean, transhipment_allowed boolean,
  incoterm text, port_of_loading text, port_of_discharge text,
  required_documents jsonb not null default '[]',
  status text not null default 'open' check (status in ('open','closed','expired')),
  created_at timestamptz not null default now(),
  unique (company_id, lc_number)
);

create table shipments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  reference text not null,
  buyer_name text,
  po_numbers text[] not null default '{}',
  lc_id uuid references lcs(id) on delete set null,
  status shipment_status not null default 'draft',
  port_of_loading text, port_of_discharge text,
  planned_ship_date date,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, reference)
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  shipment_id uuid references shipments(id) on delete cascade,
  doc_type doc_type not null,
  status doc_status not null default 'uploaded',
  storage_path text not null,
  original_filename text not null,
  mime_type text not null,
  size_bytes bigint not null,
  page_count int,
  error_message text,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
alter table lcs add constraint lcs_document_fk
  foreign key (document_id) references documents(id) on delete set null;

create table extractions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  document_id uuid not null references documents(id) on delete cascade,
  version int not null default 1,
  is_current boolean not null default true,
  pipeline text not null,            -- P1|P2|P3
  model text not null,
  ocr_engine text,
  raw_json jsonb,                    -- exactly what the model returned
  reviewed_json jsonb,               -- human-confirmed version
  ocr_pages jsonb,                   -- [{text, words:[{text,left,top,width,height}], width, height}]
  field_boxes jsonb,                 -- {field_path: {page, x, y, w, h, score}} normalised 0..1
  warnings text[] not null default '{}',
  latency_ms int, tokens_in int, tokens_out int,
  cost_usd numeric(10,6),
  created_at timestamptz not null default now(),
  confirmed_by uuid references auth.users(id),
  confirmed_at timestamptz
);

create table discrepancies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  shipment_id uuid not null references shipments(id) on delete cascade,
  rule_id text not null,             -- R01..R22
  severity severity not null,
  title text not null,
  detail text,
  doc_a uuid references documents(id) on delete set null,
  field_a text, value_a text,
  doc_b uuid references documents(id) on delete set null,
  field_b text, value_b text,
  fingerprint text not null,         -- rule_id + doc ids + values; used to avoid duplicates
  status finding_status not null default 'open',
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shipment_id, fingerprint)
);

create table bond_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  kind text not null check (kind in ('ud','back_to_back_lc','bond_licence')),
  reference_no text not null,
  issuer text,
  material_description text,
  allowed_qty numeric(18,3) not null,
  unit text not null default 'KG',
  issue_date date, expiry_date date,
  lc_id uuid references lcs(id) on delete set null,
  notes text,
  status text not null default 'open' check (status in ('open','closed','expired')),
  created_at timestamptz not null default now(),
  unique (company_id, kind, reference_no)
);

create table bond_utilizations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  bond_entry_id uuid not null references bond_entries(id) on delete cascade,
  shipment_id uuid references shipments(id) on delete set null,
  qty_used numeric(18,3) not null check (qty_used >= 0),
  used_on date not null default current_date,
  note text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table alerts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  kind text not null,                -- lc_expiry|latest_shipment|bond_expiry|bond_low|doc_missing|errors_open
  severity severity not null default 'warning',
  shipment_id uuid references shipments(id) on delete cascade,
  lc_id uuid references lcs(id) on delete cascade,
  bond_entry_id uuid references bond_entries(id) on delete cascade,
  due_date date,
  message text not null,
  dedupe_key text not null,
  email_sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (company_id, dedupe_key)
);

create table audit_log (
  id bigserial primary key,
  company_id uuid references companies(id) on delete cascade,
  user_id uuid references auth.users(id),
  action text not null,              -- e.g. document.confirm, discrepancy.resolve, member.invite
  entity text not null,
  entity_id uuid,
  before jsonb, after jsonb,
  created_at timestamptz not null default now()
);

create table usage_counters (
  company_id uuid not null references companies(id) on delete cascade,
  month date not null,               -- first day of month
  docs_processed int not null default 0,
  shipments_created int not null default 0,
  primary key (company_id, month)
);

create table plan_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  requested_plan text not null,
  requested_by uuid references auth.users(id),
  message text,
  status text not null default 'new' check (status in ('new','contacted','done','declined')),
  created_at timestamptz not null default now()
);

create index on shipments (company_id, status);
create index on documents (company_id, shipment_id);
create index on documents (status) where status in ('queued','processing');
create index on extractions (document_id, is_current);
create index on discrepancies (company_id, status, severity);
create index on alerts (company_id, read_at);
create index on bond_utilizations (bond_entry_id);
```

### 4.2 Row-level security (`0002_rls.sql`)

```sql
create or replace function public.is_member(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m where m.company_id = cid and m.user_id = auth.uid())
$$;

create or replace function public.has_role(cid uuid, roles member_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m
                 where m.company_id = cid and m.user_id = auth.uid() and m.role = any(roles))
$$;

do $$ declare t text; begin
  foreach t in array array['shipments','documents','extractions','lcs','bond_entries',
    'bond_utilizations','discrepancies','alerts','usage_counters','plan_requests'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy %I on %I for select using (is_member(company_id))', t||'_sel', t);
    execute format('create policy %I on %I for insert with check (is_member(company_id))', t||'_ins', t);
    execute format('create policy %I on %I for update using (is_member(company_id)) with check (is_member(company_id))', t||'_upd', t);
    execute format('create policy %I on %I for delete using (has_role(company_id, array[''owner'',''admin'']::member_role[]))', t||'_del', t);
  end loop;
end $$;

-- audit_log: members can read and insert, nobody can update or delete
alter table audit_log enable row level security;
create policy audit_sel on audit_log for select using (is_member(company_id));
create policy audit_ins on audit_log for insert with check (is_member(company_id));

alter table companies enable row level security;
create policy companies_sel on companies for select using (is_member(id));
create policy companies_upd on companies for update
  using (has_role(id, array['owner','admin']::member_role[]));
-- companies are created only through the create_company() function below

alter table memberships enable row level security;
create policy mem_sel on memberships for select using (user_id = auth.uid() or is_member(company_id));
create policy mem_ins on memberships for insert with check (has_role(company_id, array['owner','admin']::member_role[]));
create policy mem_upd on memberships for update using (has_role(company_id, array['owner']::member_role[]));
create policy mem_del on memberships for delete
  using (has_role(company_id, array['owner','admin']::member_role[]) or user_id = auth.uid());

alter table invites enable row level security;
create policy inv_all on invites for all
  using (has_role(company_id, array['owner','admin']::member_role[]))
  with check (has_role(company_id, array['owner','admin']::member_role[]));

alter table profiles enable row level security;
create policy prof_sel on profiles for select using (id = auth.uid());
create policy prof_upd on profiles for update using (id = auth.uid());
```

### 4.3 Storage (`0003_storage.sql`)

Create a **private** bucket named `documents`. Object path convention: `{company_id}/{document_id}/original.{ext}` and `{company_id}/{document_id}/page-{n}.jpg` for rendered pages.

```sql
insert into storage.buckets (id, name, public) values ('documents','documents', false)
on conflict (id) do nothing;

create policy docs_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and is_member((split_part(name,'/',1))::uuid));
create policy docs_write on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and is_member((split_part(name,'/',1))::uuid));
create policy docs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and has_role((split_part(name,'/',1))::uuid, array['owner','admin']::member_role[]));
```

The worker uses the service role key (bypasses RLS), so **the worker must always verify that the `document_id` it is given belongs to the `company_id` it stores results under.**

### 4.4 Functions and triggers (`0004_functions.sql`)

```sql
-- create a profile when a user signs up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- create a company and make the caller its owner (the only way to create a company)
create or replace function public.create_company(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into companies (name) values (p_name) returning id into cid;
  insert into memberships (company_id, user_id, role) values (cid, auth.uid(), 'owner');
  insert into audit_log (company_id, user_id, action, entity, entity_id)
    values (cid, auth.uid(), 'company.create', 'company', cid);
  return cid;
end $$;

-- accept an invite by token
create or replace function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv invites%rowtype;
begin
  select * into inv from invites where token = p_token and accepted_at is null and expires_at > now();
  if not found then raise exception 'invite invalid or expired'; end if;
  insert into memberships (company_id, user_id, role) values (inv.company_id, auth.uid(), inv.role)
    on conflict do nothing;
  update invites set accepted_at = now() where id = inv.id;
  return inv.company_id;
end $$;

-- keep shipments.updated_at fresh
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger shipments_touch before update on shipments
  for each row execute function public.touch_updated_at();

-- LC balance: confirmed invoice totals on shipments linked to the LC
create or replace view public.lc_balances as
select l.id as lc_id, l.company_id, l.lc_number, l.currency, l.amount,
       l.tol_plus, l.tol_minus,
       coalesce(sum((e.reviewed_json->>'total_amount')::numeric), 0) as used,
       l.amount - coalesce(sum((e.reviewed_json->>'total_amount')::numeric), 0) as remaining,
       l.amount * (1 + l.tol_plus/100) - coalesce(sum((e.reviewed_json->>'total_amount')::numeric), 0) as remaining_with_tolerance
from lcs l
left join shipments s on s.lc_id = l.id
left join documents d on d.shipment_id = s.id and d.doc_type = 'invoice' and d.status = 'confirmed'
left join extractions e on e.document_id = d.id and e.is_current
group by l.id;
alter view public.lc_balances set (security_invoker = true);

-- bond balance: allowed minus utilizations
create or replace view public.bond_balances as
select b.id as bond_entry_id, b.company_id, b.kind, b.reference_no, b.allowed_qty, b.unit, b.expiry_date,
       coalesce(sum(u.qty_used), 0) as used,
       b.allowed_qty - coalesce(sum(u.qty_used), 0) as remaining
from bond_entries b left join bond_utilizations u on u.bond_entry_id = b.id
group by b.id;
alter view public.bond_balances set (security_invoker = true);
```

**Acceptance for section 4:** a SQL test script (`supabase/tests/rls.sql`) creates two users in two companies and proves that user A cannot select, insert into, update or delete any row or storage object belonging to company B.

---

## 5. Auth, tenancy and roles

- **Sign-in methods:** email + password and magic link (Supabase Auth). Email confirmation on. Password minimum 10 characters.
- **Session:** use `@supabase/ssr` cookie sessions; a `middleware.ts` redirects unauthenticated users from app routes to `/login`.
- **Onboarding:** after first login, if the user has no membership, route to `/onboarding` where they enter the company name and call `rpc('create_company')`. Then offer the **sample data** option (section 14.2).
- **Active company:** v1 uses the user's first membership and stores the choice in a cookie (`active_company`). Always include `company_id` in queries; RLS is the safety net, not the only filter.
- **Roles:** `owner` (everything, including plan and deleting the company), `admin` (manage members, delete data), `member` (create, upload, confirm, resolve). Role checks in the UI only hide buttons; enforcement is RLS and server checks.
- **Invites:** an admin enters an email and role; the server inserts into `invites` and emails a link `/invite/{token}` through Resend. The invitee signs up or logs in, the page calls `rpc('accept_invite', {p_token})`, then redirects to the dashboard.
- **Admin (internal):** `/admin` is available only if the logged-in email is in `ADMIN_EMAILS` (checked on the server). It uses the service role client.

---

## 6. Extraction worker (FastAPI)

### 6.1 Endpoints

All endpoints except `/health` require header `X-Worker-Secret: $WORKER_SECRET` (constant-time compare) and return JSON.

- `GET /health` → `{ok: true, version, pipeline, ocr_mode, tesseract_langs: [...]}`. The `tesseract_langs` list must include `ben`; fail startup loudly if it is missing and `OCR_MODE` needs it.
- `POST /v1/process` body `{document_id, company_id}` → `202 {accepted: true}`. Runs the job in a background task.
- `POST /v1/validate-shipment` body `{shipment_id, company_id}` → `200 {errors, warnings, infos}` and upserts rows in `discrepancies` (section 8).
- `POST /v1/locate` (P1 feature) body `{extraction_id}` → recomputes `field_boxes` from stored OCR words after a human edits a value.

### 6.2 Job lifecycle for `/v1/process`

1. Load the document row; confirm `document.company_id == company_id`. If not, stop and log a security event.
2. Check plan limits and usage (section 11). If over limit: set `status='failed'`, `error_message='plan_limit'`, stop.
3. Set `status='processing'`.
4. Download the original from Storage. Reject files over 10 MB or over 10 pages: `status='failed'` with a clear message.
5. Render pages to JPEG (PyMuPDF at 170 dpi for PDFs; Pillow for images, auto-rotating using EXIF). Keep each page under 950 KB for OCR.space. Upload `page-{n}.jpg` to Storage (the review screen shows these). Record `page_count` and each page's pixel width and height.
6. OCR according to `OCR_MODE` (skip for `P1` unless `OCR_FOR_BOXES`). Store per-page `text` and `words` with positions.
7. Call Gemini per `EXTRACTION_PIPELINE` using the schema for the document's `doc_type` (from `extraction_schemas.json`: `invoice`, `packing_list`, `letter_of_credit`). For `doc_type = other`, skip extraction and mark the document `confirmed` after upload (store only the file).
8. Validate the JSON against the schema. If invalid or the call fails, retry up to 3 times with backoff (10 s, 20 s, 40 s) on rate-limit or 5xx errors. If the final attempt fails, set `status='failed'` with `error_message`.
9. Post-process (6.5): normalise dates, numbers, currency and Bengali digits; compute per-field `warnings`.
10. Locate field boxes (6.6).
11. Insert into `extractions` (mark any previous current extraction `is_current=false`), set `documents.status='needs_review'`, `processed_at=now()`, and increment `usage_counters.docs_processed`.
12. Write an `audit_log` row `document.processed`.
13. On any unhandled exception: capture it to Sentry, set `status='failed'`, and keep the OCR output if it exists so a retry can reuse it.

**Retry:** the UI "Retry" button re-calls `/v1/process` for a failed document. It must be idempotent.

**Timeouts:** overall job timeout 180 s. Gemini request timeout 90 s. OCR.space timeout 120 s.

### 6.3 Gemini call

Port `Gemini.extract()` and `build_parts()` from `reference/bakeoff_runner.py`. Keep these behaviours: `temperature=0`; `response_mime_type='application/json'`; first try `response_json_schema=schema`, and on a schema-rejection error retry once with the legacy `nullable` schema (`to_legacy_schema`); retry on 429 / 503 with backoff; record `usage_metadata` token counts; cost = tokens × configured prices.

**System prompt (use verbatim):**

```
You extract structured data from export shipping documents (commercial invoices, packing lists, letters of credit) for Bangladeshi garment exporters. Rules: copy values exactly as printed; never guess or infer a value that is not on the document; use null when a field is absent or unreadable and add a short note to extraction_warnings; dates must be ISO YYYY-MM-DD; numbers are plain numbers without currency symbols or thousand separators; currency is a 3-letter ISO code. Documents may contain English and Bengali (Bangla script), including stamps and handwriting. Copy Bengali text exactly as printed in its original script; do not translate or transliterate it, and mention in extraction_warnings when a value is in Bengali. Do not confuse Bengali digits with Latin digits: report numbers as plain Latin-digit numbers. Return only JSON that matches the schema.
```

**User message per pipeline**

- `P1`: the text "Extract the document into the schema." plus the original file (PDF or image bytes).
- `P2`: that text plus "The text below came from OCR and may contain errors; do not invent values to repair it." plus the OCR text with `--- page N ---` separators.
- `P3`: the OCR text as in P2, plus "when the page images are provided, trust the image over the OCR text", plus the page JPEGs.
- With `OCR_MODE=combined`, the OCR text contains two labelled blocks (OCR.space English, Tesseract English+Bengali).

### 6.4 AI output schemas (source of truth: `extraction_schemas.json`)

Every key is required; absent values are `null`. Dates are `YYYY-MM-DD`. Keep these field names exactly (the scoring workbook, rules and UI use them).

- **invoice:** `invoice_number, invoice_date, seller_name, seller_address, buyer_name, buyer_address, consignee_name, currency, total_amount, incoterm, payment_terms, lc_number, lc_date, po_numbers[], port_of_loading, port_of_discharge, country_of_origin, total_quantity, quantity_unit, line_items[{description, style_number, hs_code, quantity, unit, unit_price, amount}], extraction_warnings[]`
- **packing_list:** `packing_list_number, packing_list_date, invoice_number, exporter_name, consignee_name, po_numbers[], total_cartons, total_quantity, quantity_unit, gross_weight_kg, net_weight_kg, total_cbm, shipping_marks, port_of_loading, port_of_discharge, carton_lines[{carton_from, carton_to, style_number, color, quantity_pcs, gross_weight_kg, net_weight_kg}], extraction_warnings[]`
- **letter_of_credit:** `lc_number, form_of_credit, issue_date, expiry_date, expiry_place, latest_shipment_date, presentation_period_days, applicant_name, beneficiary_name, issuing_bank, advising_bank, currency, amount, tolerance_plus_percent, tolerance_minus_percent, partial_shipments_allowed, transhipment_allowed, port_of_loading, port_of_discharge, incoterm, goods_description, required_documents[{document, originals, copies}], additional_conditions[], extraction_warnings[]`

### 6.5 Post-processing

Implement as pure functions with unit tests:

- `normalize_digits(s)`: convert Bengali digits (০১২৩৪৫৬৭৮৯) to Latin digits in numeric and ID fields.
- `to_number(x)`: strip currency symbols and thousand separators; return a Decimal or null.
- `to_iso_date(x)`: accept ISO and common printed forms (`12 Dec 2026`, `12/12/2026` read day-first); reject impossible dates.
- `normalize_currency(x)`: map `US$`, `$`, `USD` to `USD`; `€` to `EUR`; `£` to `GBP`; otherwise uppercase 3 letters, or null with a warning.
- Field-level `warnings` are added when: a value is null where the document type normally has it (invoice number, total, dates, LC number); a money value has more than 2 decimals; a date is more than 2 years from today; the text contains Bengali script (informational: "contains Bengali, please verify").

### 6.6 Locating fields on the page (highlight)

For each scalar field (`invoice_number`, `invoice_date`, `total_amount`, `lc_number`, `buyer_name`, and so on):

1. Convert the value to a search string (numbers as digits only; names casefolded).
2. Slide a window of 1–8 consecutive OCR words per page; compare the normalised window text to the value with `rapidfuzz.fuzz.ratio`; accept the best match with score ≥ 85 (for numbers, the digits must match exactly).
3. Merge the matched words into one box; store normalised coordinates `{page, x, y, w, h, score}` (divide by the page pixel size) in `extractions.field_boxes` under the field name.
4. If nothing matches, store nothing for that field; the UI then shows the page without a highlight.

This is best effort and must never block extraction.

### 6.7 Dockerfile (worker)

```dockerfile
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr tesseract-ocr-eng tesseract-ocr-ben libgl1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8080
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
```

`requirements.txt` for the worker: `fastapi, uvicorn[standard], google-genai, pymupdf, pillow, pytesseract, requests, rapidfuzz, supabase, pydantic, sentry-sdk, pytest, httpx`.

**Acceptance for section 6:** with `OCR_MODE=tesseract` and `EXTRACTION_PIPELINE=P3`, uploading a sample invoice, packing list and LC (one containing Bengali) produces `needs_review` extractions with schema-valid JSON, page images in Storage, and cost and latency recorded. `/health` lists `ben` among Tesseract languages.

---

## 7. Document states, review and confirmation

### 7.1 States

`uploaded` → `queued` → `processing` → `needs_review` → `confirmed`; any step can go to `failed`. A failed document can be retried; a confirmed document can be re-opened for editing (state returns to `needs_review`; the audit log records it).

### 7.2 Upload flow

1. The user picks files on a shipment page and chooses the document type (invoice, packing list, LC, other). If an LC is uploaded outside a shipment (from the LC tracker), `shipment_id` is null.
2. The browser asks the server for a signed upload URL: `POST /api/documents/upload-url` with `{shipment_id, doc_type, filename, mime_type, size_bytes}`. The server validates type, size (≤ 10 MB) and plan limits, creates the `documents` row (`uploaded`), and returns `{document_id, upload_url, storage_path}`.
3. The browser uploads the file directly to Storage.
4. The browser calls `POST /api/documents/{id}/process`; the server sets `queued` and calls the worker `/v1/process`.
5. The UI listens with Supabase Realtime on `documents` (filtered by company) and updates status chips live. Poll every 5 s as a fallback.
6. Allowed file types: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`. Check the file's magic bytes on the server, not only the extension.

### 7.3 Review screen behaviour

- Left: page viewer (zoom, page switcher, rotate). Right: a form generated from the schema for that document type, with each field showing: label, editable value, a warning badge if the worker added a warning, and a "Bengali" badge when the value contains Bengali script.
- Focusing or hovering a field draws its highlight box on the page (from `field_boxes`) when one exists.
- Line items and carton lines are editable tables (add, delete, edit rows).
- Footer: **Confirm** (primary), **Save draft** (stores edits without confirming), **Discard changes**, **Retry extraction**.
- Confirm sends the full object. The server validates it with Zod (same shape as the schema; `null` allowed for all fields), writes `extractions.reviewed_json`, `confirmed_by`, `confirmed_at`, sets `documents.status='confirmed'`, and writes an `audit_log` row `document.confirm` with `before` = `raw_json` and `after` = `reviewed_json` plus `changed_fields[]`. (The share of fields changed by humans is the live accuracy metric.)
- Required fields for confirming: invoice needs `invoice_number`, `total_amount`, `currency`; packing list needs `total_quantity`; LC needs `lc_number`, `amount`, `currency`, `expiry_date`. Block confirm with an inline message if missing.

### 7.4 What confirming does, by type

- **Letter of credit:** upsert into `lcs` using `(company_id, lc_number)`. Map: `issue_date, expiry_date, latest_shipment_date, presentation_period_days → presentation_days, applicant_name, beneficiary_name, issuing_bank, advising_bank, currency, amount, tolerance_plus_percent → tol_plus, tolerance_minus_percent → tol_minus, partial_shipments_allowed → partial_allowed, transhipment_allowed, incoterm, port_of_loading, port_of_discharge, required_documents`. Set `lcs.document_id`. If the LC number already exists, update it and write an audit row `lc.updated` (treat as an amendment).
- **Invoice:** if the shipment has no LC and `invoice.lc_number` matches an `lcs.lc_number` of the company, show a prompt "Link this shipment to LC {number}?". If shipment `buyer_name` is empty, fill from the invoice; merge `po_numbers`; fill ports if empty.
- **Packing list:** merge `po_numbers`.
- After any confirm on a shipment, call the worker `/v1/validate-shipment` and refresh the shipment.

### 7.5 Shipment status

- `draft`: no confirmed documents.
- `in_progress`: at least one confirmed document.
- `ready_to_ship`: all required documents confirmed **and** zero open error- or warning-severity findings (acknowledged ones count as decided). Computed only; clients cannot set it.
- `shipped` and `closed`: set manually by the user; `shipped` only from `ready_to_ship`.
- **Required documents:** if an LC is linked, derive from `required_documents` (names containing "invoice" → invoice, "packing" → packing list; any others become manual checklist items such as bill of lading, certificate of origin). If no LC is linked, required = invoice + packing list.
- Add column `manual_checklist jsonb not null default '{}'` to `shipments` (migration `0005_checklist.sql`) to store ticks for non-extracted documents (`{ "Bill of Lading": true }`).
- Several documents of the same type may exist on a shipment; the rule engine uses the **latest confirmed** of each type, and the UI marks older ones "older version".

---

## 8. Discrepancy rule engine (in the worker)

### 8.1 Design

- Each rule is a pure function `rule(ctx) -> list[Finding]` in `worker/app/rules/`. `ctx` holds: `shipment`, `lc` (or null), `invoice`, `packing_list` (latest confirmed `reviewed_json` each), `other_invoices_on_lc`, and `today` (injectable for tests).
- **If an input a rule needs is null on either side, the rule produces nothing.** Never guess. (Rules R21 and R22 are the exceptions, defined below.)
- `Finding`: `{rule_id, severity, title, detail, doc_a, field_a, value_a, doc_b, field_b, value_b}`. The fingerprint is `sha1(rule_id + doc ids + value_a + value_b)`.
- **Sync procedure** (`/v1/validate-shipment`): compute all findings; upsert by `(shipment_id, fingerprint)`; any previously `open` finding not reproduced becomes `resolved` (auto, `resolved_by` null); a finding the user `acknowledged` stays acknowledged while reproduced; a `resolved` finding that reappears is re-opened. Update shipment status per 7.5. Return counts.

### 8.2 Helpers (unit-tested)

- `norm_name(s)`: casefold; remove punctuation; remove legal suffixes (`ltd, limited, inc, incorporated, co, company, corp, corporation, llc, pvt, plc, gmbh, sa, bv`, `apparel, apparels` is NOT removed); collapse whitespace; Bengali text left unchanged.
- `name_score(a, b)`: `rapidfuzz.fuzz.token_sort_ratio(norm_name(a), norm_name(b))`. ≥ 90 match; 80–89 similar (warning); < 80 mismatch (error).
- `norm_port(s)`: casefold; remove `port`, `of`, commas, country suffixes; ≥ 85 fuzzy ratio is a match.
- `qty_to_pcs(qty, unit)`: `DOZ`/`DZ`/`DOZEN` × 12; `PCS`/`PC`/`PIECES` × 1; unknown unit returns null (rule then emits a warning that units cannot be compared).
- `money_close(a, b, tol=0.05)`: absolute difference ≤ tol.
- `parse_dates`: ISO dates only (post-processing already normalised).

### 8.3 Rule catalogue

**Invoice vs LC** (needs a linked LC and a confirmed invoice)

- **R01 Currency mismatch** — error. `invoice.currency != lc.currency`. Title: "Invoice currency differs from LC".
- **R02 Invoice amount above LC limit** — error. `invoice.total_amount > lc.amount × (1 + tol_plus/100)`. Detail example: "Invoice total USD 125,000.00 exceeds LC amount USD 120,000.00 (+5% tolerance = USD 126,000.00)." If within tolerance but above `lc.amount`: severity **warning**, "Invoice uses LC tolerance".
- **R03 Cumulative LC use above limit** — error / warning. Sum of confirmed invoice totals on all shipments linked to the LC (same currency) vs `lc.amount × (1 + tol_plus/100)` (error) or vs `lc.amount` (warning). Reports the remaining balance.
- **R04 Invoice after LC expiry** — error. `invoice_date > lc.expiry_date`.
- **R05 Shipment after latest shipment date** — error. `max(invoice_date, shipment.planned_ship_date) > lc.latest_shipment_date`. The detail states which date triggered it.
- **R06 Invoice before LC issue** — info (UCP 600 14(i) allows earlier-dated documents unless the LC forbids it). `invoice_date < lc.issue_date`.
- **R07 Beneficiary vs seller** — error if `name_score < 80`, warning if 80–89. Compares `lc.beneficiary_name` and `invoice.seller_name`.
- **R08 Applicant vs buyer** — same thresholds. `lc.applicant_name` vs `invoice.buyer_name`.
- **R09 LC number mismatch** — error if `invoice.lc_number` is present and differs from `lc.lc_number` after removing spaces, dashes and slashes and casefolding; **warning** "Invoice does not quote the LC number" if null.
- **R10 Incoterm mismatch** — warning. First token (FOB, CIF, CFR, …) differs.
- **R11 Port mismatch** — warning. Loading or discharge port differs by `norm_port`.
- **R23 (P1) Partial shipment** — warning. `lc.partial_allowed = false` and `invoice.total_amount < lc.amount × (1 - tol_minus/100)`.

**Invoice vs packing list**

- **R12 Invoice number mismatch** — error. `packing_list.invoice_number` vs `invoice.invoice_number` after removing spaces, dashes, slashes, casefolding.
- **R13 Quantity mismatch** — error. Totals converted with `qty_to_pcs`; if units cannot be compared, warning.
- **R14 PO numbers differ** — warning. Set difference after normalising (remove spaces, casefold); detail lists the numbers that appear on only one document.
- **R15 Consignee vs buyer** — warning. `packing_list.consignee_name` vs `invoice.consignee_name` (or `buyer_name` when consignee is null); thresholds as R07, but never above warning.

**Internal consistency**

- **R16 Invoice lines do not sum to total** — error. `sum(line.amount)` vs `total_amount`, `money_close` with 0.05.
- **R17 Line arithmetic** — warning. For each line `quantity × unit_price` vs `amount` (tolerance 0.05); one finding listing up to the first 5 bad lines.
- **R18 Line quantities do not sum to total** — error. `sum(line.quantity)` vs `total_quantity` (same unit lines only).
- **R19 Packing totals** — error if `sum(carton_lines.quantity_pcs) != total_quantity`; warning if summed gross or net weights differ from totals by more than 0.5 kg.
- **R20 Gross below net weight** — error. `gross_weight_kg < net_weight_kg`.

**Completeness and dates**

- **R21 Missing required document** — warning when the shipment is `in_progress`; error when `planned_ship_date` is within 7 days of `today`. One finding per LC required document. Readable types (invoice, packing list, B/L, UD) need a confirmed document; any other document needs its checklist tick. Acknowledging with a note is the waiver (invoice and packing list cannot be waived). Warning when the LC records no required documents.
- **R22 Date sanity** — warning: `invoice_date` more than 7 days in the future or more than 365 days in the past; **error**: the linked LC's `expiry_date < today` while the shipment is not `shipped` or `closed` ("LC has expired"). Also the presentation deadline: B/L on-board date + LC period (21 days by default), capped by LC expiry; warning within 5 days, error once passed, until the shipment is closed.

### 8.4 Tests (mandatory)

For every rule: a passing case, a failing case, and a null-input case (no finding). Put fixtures in `worker/tests/fixtures/*.json`. Include at least three end-to-end scenarios: (a) clean shipment, no findings; (b) the demo story from the Concept Note (quantity mismatch + amount above LC), expecting exactly two errors and one warning; (c) Bengali party names where `name_score` still matches.

---

## 9. BondIQ: LC tracker and bond / UD register

### 9.1 LC tracker (`/bonds`, tab "LCs")

- Table columns: LC number, buyer (applicant), currency, amount, **used**, **remaining**, **remaining incl. tolerance**, expiry date, **days left**, latest shipment date, status.
- Row colour: red when expired or negative remaining incl. tolerance; amber when expiry or latest shipment is within 14 days or remaining is below 10% of amount; neutral otherwise.
- LC detail page: all terms, required documents list, linked shipments with their invoice totals, a progress bar (used vs amount vs tolerance), the original LC document, and the audit trail.
- Data comes from the `lc_balances` view. Days left is computed in `Asia/Dhaka`.
- Actions: upload LC (starts the standard upload and review flow with `doc_type='letter_of_credit'`), edit terms manually, mark closed.

### 9.2 Bond / UD register (`/bonds`, tab "Bonds & UDs")

- Manual entry form: kind (`ud`, `back_to_back_lc`, `bond_licence`), reference number, issuer, material description, allowed quantity, unit, issue date, expiry date, optional linked LC, notes.
- Table with `bond_balances`: allowed, used, remaining, expiry, days left, status.
- **Add utilization** dialog: quantity used, date, optional shipment, note. If the quantity exceeds the remaining balance, show "This is X above the remaining balance. Record anyway?" with a required checkbox; record the override in `audit_log`.
- Detail page lists all utilizations (with delete for admins) and a balance bar.
- Bond statuses: `open`; `expired` is set by the daily cron when `expiry_date < today`; `closed` manually.
- Automatic UD reading is explicitly post-v1. Add a visible note: "UD upload and reading is coming soon".

---

## 10. Alerts and email

### 10.1 Alert kinds and thresholds

The daily job computes alerts per company and inserts them (dedupe by `(company_id, dedupe_key)`):

- `lc_expiry`: LC `open` with `expiry_date` at 14, 7, 3, 1 days ahead, and on the day or overdue. `dedupe_key = lc_expiry:{lc_id}:{bucket}` where bucket is the threshold reached (14, 7, 3, 1, 0).
- `latest_shipment`: shipments linked to an LC, not `shipped` or `closed`, with `lc.latest_shipment_date` at the same thresholds. Key `latest_shipment:{shipment_id}:{bucket}`.
- `bond_expiry`: bond entries `open`, same thresholds. Key `bond_expiry:{bond_id}:{bucket}`.
- `bond_low`: remaining ≤ 10% of allowed (key `bond_low:{bond_id}:10`) or ≤ 0 (key `bond_low:{bond_id}:0`).
- `doc_missing`: shipments with `planned_ship_date` within 7 days and a missing required document. Key `doc_missing:{shipment_id}:{planned_ship_date}`.
- `errors_open`: shipments with open error findings and `planned_ship_date` within 7 days. Key `errors_open:{shipment_id}:{ISO week}`. Severity: `error` for day 0/overdue, 1 and 3 buckets and for expired items; `warning` otherwise.

### 10.2 Cron

- `vercel.json` cron: `{ "crons": [{ "path": "/api/cron/daily", "schedule": "0 3 * * *" }] }` (03:00 UTC = 09:00 in Bangladesh). Check the current Vercel plan limits for cron frequency; once a day is enough for v1.
- The route requires `Authorization: Bearer $CRON_SECRET`. It: (1) marks expired LCs and bonds; (2) computes and inserts alerts; (3) sends one **digest email per company** to owners and admins containing alerts with `email_sent_at is null` created in the last 3 days; (4) sets `email_sent_at`. Skip companies with nothing new. Each company is processed in its own try/catch so one failure does not stop the rest. Log counts.

### 10.3 Email content

- **Digest subject:** `ExportOps: {n} item(s) need attention ({company})`. Body: a short intro, then groups (Errors, Warnings) each listing the message, due date and a link into the app. Footer: company name, "Manage alerts in Settings", support email. Send both HTML and plain text. Use the `Asia/Dhaka` date format `12 Dec 2026`.
- **Invite:** subject `{inviter} invited you to {company} on ExportOps`; body with the accept link and expiry (7 days).
- **Upgrade request received (to `OPS_EMAIL`):** company, requester, requested plan, message, link to `/admin`.
- **Upgrade confirmation (to requester):** "We received your request and will contact you within 1 business day." **[FILL: response promise you can keep]**

### 10.4 In-app notifications

A bell icon in the header shows the unread count (`alerts.read_at is null`). The panel lists the latest 20, each linking to the LC, bond or shipment, with "Mark read" and "Mark all read". The dashboard also shows open alerts.

---

## 11. Plans, limits and manual billing

```ts
export const PLANS = {
  pilot:      { shipmentsPerMonth: 20,  docsPerMonth: 100,  seats: 3,  days: 30 },
  starter:    { shipmentsPerMonth: 100, docsPerMonth: 500,  seats: 5 },
  growth:     { shipmentsPerMonth: 500, docsPerMonth: 2500, seats: 15 },
  enterprise: { shipmentsPerMonth: Infinity, docsPerMonth: Infinity, seats: Infinity },
} as const;
```

These are starting values; the team confirms prices separately **[FILL: starter price, growth price, currency]**.

- **Enforcement points:** (a) creating a shipment checks `usage_counters.shipments_created` for the current month; (b) inviting a member checks the seat count (memberships + pending invites); (c) the worker checks `docs_processed` before processing. Over a limit, show a plain-language message with an "Upgrade" button; never silently fail.
- **Pilot expiry:** when `plan='pilot'` and `plan_expires_at < now()`, the company is **read-only**: can view and export, cannot upload, create shipments or invite. A banner explains why and offers the upgrade request.
- **Counters:** upsert into `usage_counters` with `month = date_trunc('month', now())::date`.
- **Upgrade request flow:** the "Request upgrade" button opens a dialog (plan, optional message), inserts `plan_requests`, and sends the two emails in 10.3.
- **Manual payment instructions** shown on the pricing page after a request: **[FILL: bank transfer / bKash details and invoice process]**.
- **Admin page `/admin`** (allow-listed emails only): companies table (name, created, plan, expiry, members, this month's shipments and documents, last activity); actions: set plan, extend expiry by 30 days, view requests and set their status; a page of platform metrics (documents processed, average cost per document, failure rate, share of fields edited by humans). All writes go through server routes using the service role and write `audit_log`.

---

## 12. Web application: screens and behaviour

### 12.1 Look and feel

- Tailwind + shadcn/ui, clean and quiet: neutral grays, one accent colour **[FILL: brand colour, default indigo-600]**, generous spacing, 8-pt grid.
- Fonts: `Inter` for Latin text, **`Noto Sans Bengali`** as the fallback so Bengali renders correctly everywhere (`font-family: Inter, 'Noto Sans Bengali', system-ui, sans-serif`). Load both through `next/font`.
- Status chips: uploaded/queued grey, processing blue with spinner, needs_review amber, confirmed green, failed red. Severity: error red, warning amber, info blue.
- Layout: left sidebar (Dashboard, Shipments, LCs & Bonds, Notifications, Settings; Admin for allow-listed users), top bar with page title, notification bell and user menu. On phones the sidebar becomes a slide-over menu and tables become stacked cards.
- Every list has loading skeletons, an empty state with a clear next action, and an error state with a retry button.
- Basic accessibility: keyboard focus visible, labels on all inputs, colour never the only signal, contrast AA.
- Times and dates display in `Asia/Dhaka` as `12 Dec 2026`; amounts as `USD 125,000.00`.

### 12.2 Public and auth routes

`/` landing, `/pricing`, `/login`, `/signup`, `/forgot-password`, `/invite/[token]`, `/terms`, `/privacy`, `/help`. Content in section 14.

### 12.3 `/onboarding`

Step 1: company name (required) and legal name (optional). On submit: `rpc('create_company')`. Step 2: "Start with sample data or a blank workspace?" Two buttons. Then redirect to `/dashboard` with the setup checklist visible.

### 12.4 `/dashboard` (control tower)

One screen answering "what is at risk this week?" Blocks, top to bottom:

1. **Attention row (4 cards):** shipments with open errors; LCs expiring within 14 days; bonds expiring within 14 days; shipments missing required documents. Each card is a link to a filtered list.
2. **At-risk shipments table:** reference, buyer, planned ship date, days left, status, error and warning counts, missing documents. Sorted by planned ship date, then severity. Shows up to 10; "View all" goes to `/shipments`.
3. **Upcoming deadlines (next 30 days):** merged list of LC expiries, latest shipment dates and bond expiries with the days remaining and a coloured dot.
4. **LC balances:** five LCs with the lowest remaining balance, each with a progress bar.
5. **Recent activity:** last 10 `audit_log` entries in plain language ("Rafiq confirmed Invoice INV-2026/045").
6. **Setup checklist** for new companies (upload your first LC, create your first shipment, invite a teammate). Hidden when complete or dismissed.

Empty state: "Nothing at risk right now. Upload an LC or create a shipment to get started." with two buttons.

### 12.5 `/shipments`

Table with search (reference, buyer, PO number), filters (status, has errors, planned date range), sort, pagination (25 per page). Columns: reference, buyer, LC, planned ship date, status, errors / warnings, documents (e.g. 2/3 confirmed). Primary button **New shipment**.

### 12.6 `/shipments/new` and edit

Fields: reference (required, unique per company), buyer, PO numbers (chips), linked LC (select from open LCs), port of loading, port of discharge, planned ship date, notes. Inline validation. After creating, go to the shipment page with the upload area focused.

### 12.7 `/shipments/[id]` (tabs)

- **Overview:** status, summary cards (buyer, LC with remaining balance, planned date and days left), the **required documents checklist** (each row: required document, status chip or manual checkbox, action button), open findings count, quick actions (upload, validate now, mark shipped / closed), notes.
- **Documents:** list with filename, type, status, uploaded by and when, actions (Review, Retry, Download original, Delete for admins, Enter manually). Dropzone supports drag-and-drop, file picker, and on phones **Take photo** (`<input type='file' accept='image/*,application/pdf' capture='environment'>`). Multiple files can be queued; each needs a type selected.
- **Discrepancies:** grouped by severity then status. Each finding card shows rule id, title, detail, and **both values side by side** with the document each came from and a link to open that document. Actions: **Acknowledge** (requires a short note), **Mark resolved**, **Re-open**. Filter by status. A "Re-run checks" button calls validate.
- **Timeline:** `audit_log` entries for this shipment (uploads, confirmations, edits, status changes) newest first.

### 12.8 `/documents/[id]/review`

Behaviour defined in section 7.3. Extra details: keyboard shortcuts `Ctrl+Enter` confirm, `Ctrl+S` save draft; unsaved-changes prompt; for failed documents show the error, a **Retry extraction** button and an **Enter manually** button that opens the empty form; for P1 pipelines without boxes show the pages without highlights and no error.

### 12.9 `/bonds` and detail pages

Defined in section 9. Two tabs, "LCs" and "Bonds & UDs". Detail routes `/bonds/lc/[id]` and `/bonds/entry/[id]`.

### 12.10 `/notifications`

Full list of alerts with filters (unread, kind) and mark-read actions. The header bell shows the same data in a dropdown.

### 12.11 `/settings`

- **Profile:** name, phone. (Language switch is a P1 placeholder, disabled with the label "Bengali interface coming soon".)
- **Company:** name, legal name.
- **Members:** list with roles; invite by email and role; change role (owner only); remove (admin or owner). Shows seats used vs plan.
- **Plan and usage:** current plan, pilot expiry date, usage bars for shipments, documents and seats this month, **Request upgrade** button.
- **Data and privacy:** **Delete all company data** (owner only; type the company name to confirm; removes all Storage files under the company prefix and then the company row, which cascades) and **Export data (P1)**.

### 12.12 Microcopy (use these strings)

- Upload failed: "We couldn't upload this file. Check that it is a PDF or image under 10 MB and try again."
- Extraction failed: "We couldn't read this document. You can retry, or enter the details manually."
- Needs review banner: "Check the highlighted fields against the page, then confirm. Nothing is final until you confirm."
- Bengali badge tooltip: "This value contains Bengali text. Please check it against the page."
- Plan limit: "You've reached this month's limit on your {plan} plan. Request an upgrade to continue."
- Pilot ended: "Your free pilot has ended. Your data is safe and you can still view and export it. Request an upgrade to keep working."
- Empty discrepancies (clean shipment): "No problems found. Documents agree with each other and with the LC."

---

## 13. Server API contract (Next.js route handlers)

Common rules: every route except `/api/health` and `/api/cron/daily` requires a Supabase session; the server resolves the user's company and role and rejects mismatches. Bodies are validated with Zod. Errors return `{ error: { code, message } }` with the right HTTP status (400 validation, 401 not signed in, 403 forbidden or plan limit, 404, 409 conflict, 429 rate limited, 500). Mutations write `audit_log`. Apply a simple per-user rate limit to mutation routes (60 per minute; upload and process routes 30 per minute); in-memory is acceptable for v1.

Simple reads and edits (lists, shipment fields, notes) may use the Supabase client directly under RLS. The routes below are for anything involving files, the worker, limits, emails or the service role.

- `POST /api/documents/upload-url` — body `{shipment_id?, doc_type, filename, mime_type, size_bytes}` → `{document_id, upload_url, storage_path}`. Checks type, size, plan limits, shipment ownership.
- `POST /api/documents/{id}/process` → `202`. Sets `queued`, calls worker `/v1/process` with `X-Worker-Secret`. Idempotent; if the worker is unreachable, set `failed` with a clear message.
- `POST /api/documents/{id}/confirm` — body `{reviewed_json}` → `{document, shipment_status}`. Implements 7.3 and 7.4, then calls the worker validate endpoint.
- `POST /api/documents/{id}/draft` — body `{reviewed_json}` saves without confirming.
- `POST /api/documents/{id}/reopen` — sets `needs_review`, audit row.
- `GET /api/documents/{id}/signed-url?kind=original|page&n=1` → `{url}` valid 5 minutes (created with the user's session so RLS applies).
- `DELETE /api/documents/{id}` — admin or owner; deletes row and Storage objects; re-validates the shipment.
- `POST /api/shipments` — body per 12.6; checks monthly limit; increments counter.
- `PATCH /api/shipments/{id}` — edit fields, link LC, change status, update `manual_checklist`; re-validates when `lc_id` changes.
- `POST /api/shipments/{id}/validate` → calls the worker; returns counts.
- `POST /api/discrepancies/{id}/status` — body `{status, note?}`; `acknowledged` requires a note.
- `POST /api/bonds` and `PATCH /api/bonds/{id}` — bond entries. `POST /api/bonds/{id}/utilizations` — body `{qty_used, used_on, shipment_id?, note?, override?}`; if it would exceed remaining and `override` is not true → `409 {code:'exceeds_balance', over_by}`. `DELETE /api/bonds/{id}/utilizations/{uid}` (admin).
- `PATCH /api/lcs/{id}` — manual edits of LC terms; `POST /api/lcs/{id}/close`.
- `POST /api/members/invite` — body `{email, role}`; checks seats; sends email.
- `PATCH /api/members/{user_id}` (role, owner only) and `DELETE /api/members/{user_id}`.
- `POST /api/plan-requests` — body `{requested_plan, message?}`; sends emails.
- `POST /api/company/delete` — owner only, body `{confirm_name}`; deletes Storage prefix then company.
- `POST /api/admin/companies/{id}/plan` — body `{plan, extend_days?}`; allow-listed emails only.
- `GET /api/health` → `{ok:true, db:true, worker:true|false}` (pings Supabase and the worker `/health`).
- `GET /api/cron/daily` — section 10.2.

---

## 14. Public site, onboarding, sample data and legal

### 14.1 Landing page (`/`)

- **Hero headline:** "Catch export document errors before your shipment gets stuck."
- **Subhead:** "ExportOps reads your invoices, packing lists and LCs — in English and Bengali — checks them against each other, and tracks your LC and bond deadlines."
- **Buttons:** "Start your free 30-day pilot" (to `/signup`) and "Watch the 2-minute demo" **[FILL: demo video URL]**.
- **Sections:** the problem (three short pains); how it works (1 Upload, 2 Review, 3 Ship with confidence); features (document reading, discrepancy checks, LC and bond tracker, alerts, team and audit trail); Bengali and phone-photo support; privacy and security statements that are true (private per-company workspace, encrypted in transit, you can delete your data); pricing teaser linking to `/pricing`; FAQ; footer with Terms, Privacy, Help, support email.
- **FAQ entries:** Does it replace my bank or C&F agent? (No.) Does the AI make decisions? (No, you confirm everything; rules do the checks.) What file types work? Is my data safe and who can see it? Can it read Bengali? What happens after the free pilot? How do I pay? (Manual invoice for now.)
- Do not claim certifications, partnerships or customer logos you do not have.

### 14.2 Sample data

"Load sample data" (onboarding and Settings) creates, for the company: LC `SAMPLE-LC-001` (USD, open, expiry about 30 days ahead), shipment `SAMPLE-SHIP-001` (clean, ready to ship) and `SAMPLE-SHIP-002` (contains a quantity mismatch and an amount above the LC limit), each with synthetic confirmed documents (rows created directly with `reviewed_json`; original files are small synthetic PDFs from `/seed/sample_docs/`), and one bond entry `SAMPLE-UD-001` that is about 80% used. "Remove sample data" deletes everything whose reference starts with `SAMPLE-`. Sample data does not count toward plan limits.

### 14.3 Seed script

`scripts/seed.ts` creates two companies with users (for RLS and e2e tests) and loads sample data. Never run it against production.

### 14.4 Legal pages

- **Terms of Service** and **Privacy Policy** as simple pages. Use a reputable template and have a lawyer or a trusted adviser review before launch **[FILL: legal reviewer, or accept the risk in writing]**. Both must name the service operator **[FILL: legal / trading name, address, support email]**.
- Privacy Policy must state: what data is collected (account details, uploaded documents and the data extracted from them, usage logs); why; that documents are processed by AI and OCR providers (list processors: Supabase, Google Gemini API, Vercel, Resend, Sentry, worker host); that real customer documents are only sent to a paid API tier whose terms say the data is not used to improve the provider's models **[FILL: confirm against Google's current terms before launch]**; retention (kept until the customer deletes it or closes the account); deletion (Settings → Delete all company data); security measures; contact.
- Terms must cover: acceptable use, no legal or banking advice ("ExportOps flags possible discrepancies; you remain responsible for documents submitted to banks and authorities"), pilot terms, plans and manual billing, limitation of liability, termination.

### 14.5 Help page (`/help`)

Six short articles: how to upload and photograph documents (flat, well lit, whole page, no shadows); how to review and confirm; understanding discrepancies and severities; how LC balance is calculated; Bengali documents tips; plans and upgrading.

---

## 15. Security, privacy, reliability and monitoring

### 15.1 Security checklist (all P0)

- **Secrets:** only in environment variables. The service role key never reaches the browser or git. Rotate keys if ever exposed.
- **Authorisation in layers:** RLS on every table and storage object; server routes re-check role and company; the worker re-checks that the document belongs to the company.
- **Signed URLs:** 5-minute lifetime, generated with the user's session.
- **Uploads:** check MIME type **and magic bytes**, size ≤ 10 MB, page count ≤ 10; generate the storage name from UUIDs (never trust the filename); store the original filename only as display text, escaped on render. There is no virus scanning in v1; only PDFs and images are accepted. Note this risk in `docs/DECISIONS.md`.
- **Worker:** requires `X-Worker-Secret`; no CORS; request size limit; not linked from the public site. Use an IP allow-list or private networking if the host offers it.
- **Untrusted text:** everything the AI or OCR returns is untrusted. Render it as plain text only (React escaping; no HTML or markdown rendering of extracted values). Prefix cells that start with `=`, `+`, `-` or `@` with a single quote in any CSV export. The model is given no tools, so text inside a document that tries to instruct the model can only change extracted values, which the human reviews and the rules cross-check.
- **HTTP headers** (via `next.config.ts`): Content-Security-Policy (self + Supabase + Sentry + fonts), `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, HSTS (Vercel provides).
- **Dependencies:** commit lockfiles; run `npm audit` and `pip-audit` before launch and fix high severity items.
- **Logging:** never log document contents, extracted values or full emails; log ids and error codes only.
- **Backups:** confirm the Supabase plan includes daily database backups **[FILL: confirm plan / backup retention]**. Storage objects are not covered by database backups; schedule a weekly export of the `documents` bucket if customers rely on it **[FILL: decision]**.
- **Account safety:** email confirmation, 10-character minimum password, Supabase login rate limiting.
- **Incident process:** a named person **[FILL: owner]** revokes keys, assesses impact and notifies affected customers by email; write the 5-step version in `docs/INCIDENT.md`.

### 15.2 Privacy requirements

- Sign-up requires accepting Terms and Privacy (checkbox, stored with a timestamp in `profiles` via an added column `terms_accepted_at`).
- **Real customer documents may only be processed with a paid Gemini tier** with billing enabled **[FILL: confirm billing is on before first pilot upload]**. Free-tier keys are for dummy data only. The worker logs the model and a `PAID_TIER=true|false` env flag at startup; if `false` and `NODE_ENV=production`, show a banner to admins in `/admin` ("Free-tier AI key in use: do not process real customer documents").
- Delete-my-data works end to end (12.11) and is tested.
- Data minimisation: do not store anything the product does not use.

### 15.3 Reliability

- **Idempotent jobs:** processing the same document twice must not create duplicate current extractions (set old ones `is_current=false` in the same transaction).
- **Stuck-job reaper:** documents in `queued` or `processing` for more than 10 minutes become `failed` with `error_message='timeout'`. Run it in the daily cron **and** whenever a shipment's documents tab loads (server-side).
- **Rate limits:** Gemini free and paid tiers have per-minute limits. The worker uses a simple semaphore (max 3 concurrent Gemini calls) and queues the rest in memory; a restart re-queues documents still `queued` older than 2 minutes at startup.
- **Abuse cap:** at most 200 documents per company per day regardless of plan.

### 15.4 Monitoring

- **Sentry** in web and worker with release tags and user id (not email) as context.
- **Health checks:** `/api/health` and worker `/health` pinged by an uptime monitor **[FILL: tool]** that alerts **[FILL: email / phone]**.
- **Cost guard:** set a budget alert and a spending cap on the Google project **[FILL: monthly cap]**; the admin metrics page shows the cost sum of the month.
- **Admin metrics:** documents processed, median and p95 latency, failure rate, average cost per document, share of fields edited by humans, active companies in the last 7 days.
- **Performance targets:** dashboard renders in under 2 s with 500 shipments; median extraction under 30 s per document; confirm action under 1 s.

---

## 16. Build plan, day by day (with Antigravity prompts)

Owners: **Dev** (builder), **Product** (Yarin), **QA** (third member). Every day ends with: tests passing, deployed to staging, a short note in `docs/DECISIONS.md`. Paste each prompt into Antigravity with `docs/IMPLEMENTATION.md` available in the workspace.

### Day 0 — Mon 30 Nov: set up everything

**Tasks:** create the accounts in 3.1; create the repo and folders in section 0; add `AGENTS.md`; copy the supplied files; create `.env.example`; scaffold the web app and the worker; run migrations; deploy an empty web app to Vercel and the worker `/health` to the worker host. **Product/QA:** collect the 20 bake-off documents (7 invoices, 7 packing lists, 6 LCs; include Bengali and phone photos; anonymise).

```text
Read docs/IMPLEMENTATION.md fully. Scaffold the monorepo exactly as in section 0: /web (Next.js 15 App Router, TypeScript strict, Tailwind, shadcn/ui, @supabase/ssr, Zod, TanStack Query, Sentry) and /worker (FastAPI, Python 3.12, the folder app/ with main.py, config.py, deps.py, routers/, services/, rules/, tests/). Create supabase/migrations 0001-0004 from section 4 verbatim. Add .env.example files listing every variable in section 3.2 with no values. Implement GET /health in the worker (returns tesseract languages and fails startup if ben is missing when OCR_MODE needs it), GET /api/health in web, and the Dockerfile from 6.7. Do not implement features yet.
```

**Acceptance:** both health endpoints green on deployed URLs; migrations applied; Storage bucket exists.

### Day 1 — Tue 1 Dec: decide the pipeline; auth and tenancy

**Tasks:** Product/QA run the bake-off (workbook + `bakeoff_runner.py`), set `EXTRACTION_PIPELINE`. Dev builds sections 5 and 4.2 tests.

```text
Implement section 5: Supabase email+password and magic-link auth, middleware redirecting unauthenticated users, /login /signup /forgot-password, /onboarding (create_company RPC), /invite/[token], active_company cookie, role helper, and the Settings > Members page with invites by email (Resend). Write supabase/tests/rls.sql that proves cross-company isolation on every table and the storage bucket. Add Playwright test: sign up, create company, see empty dashboard.
```

**Acceptance:** two users in two companies cannot see each other's data; invite flow works end to end.

### Day 2 — Wed 2 Dec: upload and the extraction worker (invoice first)

```text
Implement sections 7.1-7.2 and 6 for doc_type=invoice. Web: shipments table CRUD (12.5-12.6 minimal), /api/documents/upload-url, direct upload to Storage, /api/documents/[id]/process, realtime status chips. Worker: port render_pages, OCR (tesseract eng+ben, ocrspace, combined), Gemini extraction and retries from worker/reference/bakeoff_runner.py; implement the job lifecycle in 6.2, post-processing in 6.5, cost and latency recording, usage counters. Load schemas from worker/schemas/extraction_schemas.json. Add pytest tests for the normalisers and for the pipeline with a mocked Gemini client.
```

**Acceptance:** upload a sample invoice (clean PDF and a phone photo) and see `needs_review` with schema-valid JSON in `extractions`.

### Day 3 — Thu 3 Dec: packing list, LC, review screen

```text
Extend the worker to packing_list and letter_of_credit. Build /documents/[id]/review exactly as in 7.3 and 12.8: page viewer with zoom, schema-driven editable form, line-item and carton tables, field highlight from field_boxes (implement 6.6 locate), Bengali badge, warnings, Save draft, Confirm, Retry, Enter manually. Implement /api/documents/[id]/confirm with the effects in 7.4 (LC upsert, shipment fill) and audit_log before/after with changed_fields.
```

**Acceptance:** an LC with Bengali text is confirmed into `lcs`; the highlight appears for at least invoice number and total on a clean PDF.

### Day 4 — Fri 4 Dec: rule engine and discrepancy UI

```text
Implement the rule engine in worker/app/rules/ exactly as catalogued in section 8 (R01-R23, helpers, sync procedure, fingerprints, auto-resolve) and POST /v1/validate-shipment. Write the three tests per rule and the three end-to-end scenarios in 8.4 using fixtures in worker/tests/fixtures. In web, build the Discrepancies tab (12.7) with side-by-side values, acknowledge-with-note, resolve, re-run checks, and shipment status computation (7.5).
```

**Acceptance:** the demo scenario in Appendix B yields exactly two errors and one warning.

### Day 5 — Sat 5 Dec: BondIQ

```text
Implement section 9: /bonds with LCs and Bonds & UDs tabs, LC detail page with progress bar from lc_balances, bond entry form, utilizations with the exceeds-balance override flow (409 exceeds_balance), bond detail page, closing LCs and bonds, audit logging. Use the bond_balances and lc_balances views. Add tests for balance maths including tolerance.
```

**Acceptance:** linking a confirmed invoice to an LC changes its remaining balance; a utilization over the balance requires the override and is audited.

### Day 6 — Sun 6 Dec: dashboard and shipment pages

```text
Build the dashboard exactly as in 12.4 and complete the shipment detail page (12.7): Overview with required-documents checklist and manual checklist, Documents with dropzone and mobile camera capture, Timeline from audit_log. Add skeleton, empty and error states everywhere. Make all tables stack as cards on phones.
```

**Acceptance:** a new company sees helpful empty states; the dashboard matches seeded sample data.

### Day 7 — Mon 7 Dec: alerts, cron, emails

```text
Implement section 10: alert computation with dedupe keys, /api/cron/daily with CRON_SECRET, expiry marking, stuck-job reaper (15.3), digest emails via Resend (HTML + text), invite email, in-app bell and /notifications. Add vercel.json cron. Write tests that run the alert computation with an injected today and assert the buckets and dedupe.
```

**Acceptance:** calling the cron route locally with seeded data creates the expected alerts and one email per company.

### Day 8 — Tue 8 Dec: plans, admin, public site

```text
Implement section 11 (PLANS config, usage counters, enforcement points, pilot read-only mode, plan_requests flow with emails, /admin with allow-listed emails) and section 14 (landing, pricing, terms, privacy, help, sample data loader/remover, seed script). Use copy from 12.12 and 14.1. Leave [FILL] placeholders visibly marked in legal pages.
```

**Acceptance:** exceeding a limit shows the upgrade dialog; an expired pilot becomes read-only; sample data loads and removes cleanly.

### Day 9 — Wed 9 Dec: hardening

**Tasks:** everything in section 15; Sentry on both services; headers; dependency audit; delete-company flow; Bengali end-to-end test (upload, review, confirm, show, export); mobile pass on a real Android phone and an iPhone if available; accessibility check; performance check with 500 seeded shipments.

```text
Implement section 15 fully: security headers, upload magic-byte validation, rate limiting on mutation routes, the PAID_TIER banner, the company delete flow that removes Storage objects and cascades, structured logging without document content, Sentry in both services. Then run and fix: RLS tests, all unit tests, Playwright e2e for the six flows in section 17, npm audit and pip-audit.
```

**Acceptance:** all tests green; no high-severity audit findings.

### Day 10 — Thu 10 Dec: pilots start

**Tasks:** QA/Product onboard 2–3 pilot users on staging or production **[FILL: pilot users]**; watch Sentry and the admin metrics live; log every issue in a table (severity, repro, owner). Dev fixes blockers same day.

### Day 11 — Fri 11 Dec: fix and measure

**Tasks:** fix pilot findings; re-run the bake-off scoring on the final pipeline with pilot documents; record accuracy, median latency and cost per document; update the Concept Note placeholders (unit cost, margin, accuracy); write the 6 help articles.

### Day 12 — Sat 12 Dec: freeze

**Tasks:** code freeze (bug fixes only); production deploy; test the whole journey on a **clean account** on a phone and a laptop; restore test (backup or migration re-run on a scratch project); record the 2-minute demo video; prepare the submission pack.

### Day 13 — Sun 13 Dec: ship

**Tasks:** final checklist in section 18; announce to pilots; submit; tag release `v1.0.0` and write release notes.

---

## 17. Testing plan

- **Unit (worker):** normalisers, helpers, every rule (pass / fail / null), BondIQ maths, plan limit functions. **Unit (web):** Zod schemas, plan helpers, date formatting.
- **Integration (worker):** pipeline with mocked Gemini and OCR for each pipeline mode; failure paths (rate limit, invalid JSON, timeout) end in `failed` with a message; retry succeeds.
- **Security:** `supabase/tests/rls.sql` (cross-company on every table and storage); API tests that a member of company A cannot call routes for company B objects; worker rejects a missing or wrong secret.
- **E2E (Playwright), six flows:** (1) sign up → company → sample data; (2) upload LC photo → review → confirm → LC appears in tracker; (3) create shipment → upload invoice and packing list → discrepancies appear → fix → status ready; (4) invite a teammate and accept; (5) hit a plan limit → upgrade request; (6) delete company data.
- **Manual QA matrix:** Android Chrome, iPhone Safari, desktop Chrome and Edge; slow 3G throttling; Bengali stamp and handwriting samples; 10 MB file; 11 MB file (rejected); wrong file type renamed to .pdf (rejected by magic bytes); corrupted PDF and password-protected PDF (clear failure message); 10-page PDF and 11-page PDF.
- **Accuracy test:** re-run the bake-off workbook on the final pipeline; require critical-field accuracy at or above the threshold set on the workbook's Start sheet (starting at 95%) on English documents, and report Bengali separately.
- **Concurrency:** 20 documents uploaded at once complete without errors (queued by the semaphore).

---

## 18. Launch checklist (Sun 13 Dec)

- [ ] Production domain live over HTTPS **[FILL: domain]**; email sending domain verified
- [ ] Production Supabase project with migrations applied; backups confirmed
- [ ] Gemini billing enabled (paid tier) and a spending cap set
- [ ] All environment variables set in production (section 3.2); no free-tier key in production
- [ ] Worker deployed, `/health` shows `ben`; uptime monitor active
- [ ] Sentry receiving events from web and worker
- [ ] Terms, Privacy and Help pages live with real names and contacts filled in
- [ ] Pricing page shows prices and payment instructions **[FILL]**
- [ ] A clean-account journey completed on phone and laptop in under 10 minutes
- [ ] RLS tests and e2e tests green on the release commit
- [ ] Sample data loads and removes cleanly
- [ ] Admin page accessible only to allow-listed emails
- [ ] Demo video recorded; backup copy of the demo offline
- [ ] Pilot users informed; support email monitored
- [ ] Release tagged `v1.0.0`

---

## 19. After v1 (backlog, in order)

1. Bengali user interface and Bengali alert emails.
2. UD and bill-of-lading extraction schemas and rules.
3. WhatsApp alerts (Meta WhatsApp Cloud API; business verification takes time, start early).
4. Payment gateway (bKash or SSLCommerz) and self-serve upgrade.
5. PDF export of a shipment summary and the bank submission pack.
6. C&F and multi-client workspaces.
7. ERP and bank integrations; buyer portal.

---

## Appendix A. Fill-in register (everything the team must supply)

- Keys and URLs: Supabase URL, anon key, service role key; Gemini API key and confirmed model id; Gemini token prices; OCR.space key (optional); Resend API key and sender address; Sentry DSNs; Worker URL and secret; Cron secret; app URL.
- Hosting choices: Supabase region; worker host; uptime monitor and alert contact.
- Business: starter and growth prices and currency; manual payment instructions; response promise for upgrade requests; legal / trading name and address; support email; admin emails; ops email; brand colour; demo video URL; pilot users; NRB collaborator.
- Decisions: bake-off winner (`EXTRACTION_PIPELINE`) and OCR mode; storage backup decision; legal reviewer; incident owner; Google spending cap; measured cost per document.

## Appendix B. Demo scenario fixtures (use for tests and for the demo)

**LC `LC-2026-0457`:** currency USD, amount 120000, `tol_plus` 5, `tol_minus` 5, issue 2026-10-20, expiry 2027-01-31, latest shipment 2026-12-31, beneficiary "Sample Garments Ltd", applicant "Northwind Retail GmbH", required documents: Commercial Invoice, Packing List, Bill of Lading.

**Shipment 1** (`SAMPLE-SHIP-001`, clean): invoice `INV-2026/041` total 78000 USD, quantity 6000 PCS; packing list agrees (invoice number, 6000 PCS, same PO numbers). Expected findings: none.

**Shipment 2** (`SAMPLE-SHIP-002`): invoice `INV-2026/045` total 52000 USD, quantity 6000 PCS, **does not quote the LC number**, PO numbers `4471, 4472`; packing list says quantity 5940 PCS, PO numbers `4471`.

Expected findings for shipment 2: **R03 error** (cumulative use 130000 exceeds 126000 limit); **R13 error** (6000 vs 5940 PCS); **R09 warning** (invoice does not quote the LC number); also **R14 warning** (PO 4472 only on the invoice). For the Day 4 acceptance test and the live demo, give the packing list both PO numbers (4471 and 4472) so R14 does not fire: the result is then exactly two errors (R03, R13) and one warning (R09). Keep the PO-mismatch variant as a separate test for R14.

## Appendix C. Suggested code structure

```
web/src/
  app/(public)/            landing, pricing, terms, privacy, help, login, signup
  app/(app)/dashboard|shipments|documents|bonds|notifications|settings|admin
  app/api/...              routes from section 13
  components/ui            shadcn components
  components/domain        StatusChip, FindingCard, ReviewForm, PageViewer, BalanceBar
  lib/supabase/            server.ts, client.ts, admin.ts (service role, server only)
  lib/plans.ts  lib/schemas/  lib/format.ts (Asia/Dhaka, money)  lib/email/
worker/app/
  main.py  config.py  deps.py (secret check)
  routers/ process.py validate.py locate.py health.py
  services/ storage.py render.py ocr.py gemini.py postprocess.py locate.py usage.py
  rules/ __init__.py engine.py helpers.py r01_r23 modules
  tests/ fixtures/ test_rules_*.py test_pipeline.py
```
