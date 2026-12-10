# ExportOps — Agent Working Rules

1. Read `docs/IMPLEMENTATION.md` before every task.
2. Follow its database schema (`supabase/migrations/`), rule catalogue (R01–R23), folder layout (`web/`, `worker/`, `supabase/`, `docs/`), and API contracts exactly.
3. Never commit secrets. Keep `.env.example` files (`web/.env.example`, `worker/.env.example`) current.
4. Every discrepancy rule and every API route needs a test.
5. Ask a question instead of guessing when something is ambiguous.
6. Small commits, one per milestone step.
7. Conventions:
   - TypeScript strict mode (`web/`).
   - Python 3.12 with type hints (`worker/`).
   - UTF-8 everywhere; Bengali script preserved as printed in Unicode.
   - Dates stored as ISO `date` / `timestamptz`; money stored as `numeric(18,2)`; user-facing times shown in `Asia/Dhaka`.
   - Record architecture/implementation decisions in `docs/DECISIONS.md` rather than inventing scope.
8. Frontend Design, Typography & UX Standards:
   - Follow `web/AGENTS.md` and the installed workspace skills under `.agents/skills/`:
     - `typography-and-font-system` (self-hosted fonts, modular scale, `tabular-nums`, Bengali pairing)
     - `frontend-color-grading` (Light+Dark semantic tokens, `#165144` / `#41B784` palette, WCAG AA contrast, zero AI clichés)
     - `enterprise-layout-ux` (spacing rhythm, card/table/form consistency, mobile responsiveness)
