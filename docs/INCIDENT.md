# ExportOps — 5-Step Security & Privacy Incident Runbook

**Incident Owner:** [FILL: named owner & phone/email]

Follow these five steps immediately if a secret, API key, database credential, or customer document exposure is suspected:

1. **Contain & Revoke Keys (0–15 min):**
   - Rotate compromised keys immediately (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `WORKER_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`) in Supabase, Google Cloud, Vercel, and the worker host.
   - If the worker or web app is under active abuse, temporarily revoke `WORKER_SECRET` to halt extraction jobs.
2. **Preserve Evidence (15–30 min):**
   - Export relevant Sentry events, Vercel/worker request logs, and `audit_log` rows for the affected window (storing IDs and timestamps — never copy raw customer documents into chat/tickets).
3. **Assess Scope & Impact (30–90 min):**
   - Identify which `company_id`s, user accounts, or storage paths were touched and confirm whether cross-tenant access occurred (`supabase/tests/rls.sql`).
4. **Fix & Verify:**
   - Patch root cause, add a regression test, deploy, and verify health endpoints (`/api/health`, worker `/health`) and RLS tests.
5. **Notify & Post-Mortem (within 24 hours):**
   - Email affected company owners from `[FILL: support email]` explaining what happened, what data was affected, and what actions were taken. Record lessons learned in `docs/DECISIONS.md`.
