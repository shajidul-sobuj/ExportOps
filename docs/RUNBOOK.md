# ExportOps — Operations Runbook

How to deploy, monitor and recover the production stack. Security and privacy incidents follow `docs/INCIDENT.md`. Showcase specifics are in `docs/DEMO_DAY.md`.

## 1. Stack at a glance

| Part | Where | Notes |
|---|---|---|
| Web | Vercel, auto-deploys `web/` from `main` | Merge only when **CI** (`.github/workflows/ci.yml`) is green. |
| Worker | Azure Container Apps, **koreacentral** (Seoul) | Image `ghcr.io/<owner>/exportops-worker:latest`, published only after Pytest passes. **Never move it to `eastasia` (Hong Kong): Gemini geoblocks it** (`400 FAILED_PRECONDITION`). |
| Database, auth, storage | Supabase, ap-northeast-1 (Tokyo) | RLS on every tenant table; private `documents` bucket. |

## 2. Deploying

1. Open a PR. CI runs tsc, Vitest, the build, e2e (pitch, business flows, visual + axe), worker Pytest and the RLS suite.
2. Merge to `main`. Vercel deploys the web app; the worker workflow publishes a new image if `worker/` changed. Then restart the Container App revision to pick up `latest`.
3. **Database migrations are not automatic.** Apply new files in `supabase/migrations/` in order (Supabase SQL editor or `supabase db push`) *before* deploying code that needs them.
   - Pending as of 2026-12-15: **`0010_rate_limits.sql`** (shared rate limiter). Until it is applied, the app logs one warning and falls back to the per-instance limiter.
   - **`0014_processing_jobs.sql`** (durable DB-leased document-processing queue) must be applied before deploying the M4 web + worker queue release.
4. After deploying: `cd web && npx tsx ../scripts/preflight.ts` (with production env vars loaded) and open `/api/health`.

### Auth email templates (once per Supabase project)
Supabase sends password reset, sign-up confirmation and magic-link emails itself. Paste the branded EN + বাংলা templates from `supabase/templates/` into Supabase Dashboard → Authentication → Email Templates:
- `recovery.html`: Reset Password. Subject: "Reset your ExportOps password · পাসওয়ার্ড রিসেট"
- `confirmation.html`: Confirm signup. Subject: "Confirm your ExportOps email · ইমেইল নিশ্চিত করুন"
- `magic_link.html`: Magic Link. Subject: "Your ExportOps sign-in link · সাইন-ইন লিংক"

They are generated from `web/lib/email/auth-templates.ts`. After editing that file, run `UPDATE_AUTH_TEMPLATES=1 npx vitest run tests/email-templates.test.ts` in `web/`, then paste the files again.

## 3. Monitoring (set up once)

- **Errors:** set `NEXT_PUBLIC_SENTRY_DSN` (web, Vercel) and `SENTRY_DSN` (worker).
  - The web app reports server errors (`instrumentation.ts`, including route handlers and server components via `onRequestError`), browser errors (`instrumentation-client.ts`) and error boundaries.
  - Emails, cookies and auth headers are stripped before sending (`lib/monitoring.ts`).
  - Releases are tagged with the Vercel commit SHA. On Vercel, turn on "Automatically expose System Environment Variables" so the browser sees `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`.
- **Uptime:** point a monitor (for example UptimeRobot or Better Stack, both free) at:
  - `https://<app>/api/health?strict=1`. It returns **503** when the database or worker is down; without `strict` it always returns 200.
  - `https://<worker>/health`.
  - Alert by email and phone to the on-call person. `[FILL: tool, alert contacts]`
- **Usage and cost:** the Gemini cost per document is stored on each extraction. Review it weekly in `/admin`.

## 4. Common incidents

| Symptom | Check | Fix |
|---|---|---|
| Documents stuck in "Reading" | `/api/health` → `worker:false`? Container App logs; `processing_jobs` table | Restart the revision. Expired leases (`lease_expires_at < now()`) are reclaimed automatically by `claim_processing_job`; retry dead jobs via SQL below or `/admin` → OCR jobs. |
| Gemini `400 FAILED_PRECONDITION` | Worker region | Must be `koreacentral` (or another Gemini-supported region). |
| Many 429 responses | `rate_limit_buckets` in Supabase | Limits are 60/min for mutations and 30/min for uploads per user. Clear a key with `delete from rate_limit_buckets where key = '<scope>:<user_id>'`. |
| Sign-in loop or 401s everywhere | Supabase status page; `NEXT_PUBLIC_SUPABASE_*` env vars on Vercel | Re-deploy after fixing env; never paste keys into issues or chat. |
| Daily alerts not sent | Vercel cron logs for `/api/cron/daily` | Check `CRON_SECRET`, Resend and WhatsApp keys; trigger manually from `/admin` → Overview. |

### Inspecting and retrying dead processing jobs (`processing_jobs`)

Documents that fail `max_attempts` (default 3) move to `status = 'dead'` in `processing_jobs` and mark `documents.status = 'failed'` with `last_error`.

Inspect recent failed/dead jobs in Supabase SQL Editor (service role):
```sql
select id, company_id, document_id, status, attempts, max_attempts,
       leased_by, lease_expires_at, run_after, last_error, updated_at
  from public.processing_jobs
 where status in ('dead', 'failed', 'running')
 order by updated_at desc
 limit 50;
```

Retry a dead job (once the underlying issue such as quota/network/config is fixed) by resetting it back to `queued` (or re-enqueuing via `/admin` → OCR jobs):
```sql
-- Reset a single dead job and its document back to queued:
update public.processing_jobs
   set status = 'queued',
       attempts = 0,
       run_after = now(),
       leased_by = null,
       lease_expires_at = null,
       last_error = null
 where id = '<job_uuid>'
   and status = 'dead';

update public.documents
   set status = 'queued',
       error_message = null,
       queued_at = now()
 where id = '<document_uuid>';
```

## 5. Backups and restore

- Turn on **Point-in-Time Recovery** in Supabase (paid add-on) before onboarding paying customers. Without it, Supabase keeps daily backups for the plan's retention window.
- Restore drill (once before launch, then each quarter):
  1. Restore into a *new* project.
  2. Point a preview deployment at it.
  3. Run the pitch spec against that preview.
  4. Delete the project.
- Storage files (`documents` bucket) are not covered by database PITR. Keep a scheduled bucket copy if customers need file-level recovery.

## 6. Secrets and rotation

- Secrets live only in Vercel / Azure / GitHub settings. Never commit them; `web/.env.example` and `worker/.env.example` list names only.
- Rotate on staff change or suspected leak:
  1. Supabase service role key
  2. `WORKER_SECRET` (web and worker together)
  3. Gemini key
  4. Resend and WhatsApp tokens
  5. `CRON_SECRET`
  Redeploy after each change.
- `ENABLE_DEMO_LOGIN` must be `false` in production. The preflight script fails if it is `true`.
