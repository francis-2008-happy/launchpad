-- Mock interviews (issue #94).
-- Saves the AI practice questions a candidate generated for a job, so returning
-- to the job page shows them again without calling the AI.
--
-- Who can do what:
--   candidates  read their own practice questions
--   admins      read everything
--   nobody      inserts, updates, or deletes through the API
--
-- Practice is private to the candidate, so employers cannot read this table.
-- Like match_analyses, only our server code writes it (with the secret key, see
-- src/lib/supabase/admin.ts), so the saved questions always come from the AI
-- and our checks in src/lib/interview/questions.ts.

create table public.mock_interviews (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  -- The questions, e.g. [{"question": "How would you...?", "skill": "React"}].
  -- "skill" is null for general questions.
  questions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One set of questions per candidate per job. "New questions" replaces it.
  unique (job_id, candidate_id)
);

create index mock_interviews_candidate_id_idx on public.mock_interviews (candidate_id);

create trigger mock_interviews_set_updated_at before update on public.mock_interviews
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.mock_interviews enable row level security;

create policy "Candidates and admins can view mock interviews"
  on public.mock_interviews for select
  to authenticated
  using (
    candidate_id = (select auth.uid())
    or (select private.is_admin())
  );

-- Extra safety on top of RLS: signed-in and signed-out users can only read this table.
revoke insert, update, delete on public.mock_interviews from anon, authenticated;
