-- 0020_presentation_days_range.sql
-- An absurd presentation period would push the deadline out of reach and silence R22 and its alert.
-- NOT VALID: existing rows are not blocked, every new write is checked.
alter table public.lcs drop constraint if exists lcs_presentation_days_range;
alter table public.lcs add constraint lcs_presentation_days_range
  check (presentation_days is null or presentation_days between 0 and 365) not valid;
