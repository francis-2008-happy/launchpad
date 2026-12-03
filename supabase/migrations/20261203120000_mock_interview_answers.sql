-- Mock interview answers (issue #95).
-- Saves the candidate's latest answer to each practice question, with the AI's
-- feedback (strengths and improvements), so it is still there after a reload.
--
-- Who can do what:
--   candidates  read the answers and feedback for their own practice interviews
--   admins      read everything
--   nobody      inserts, updates, or deletes through the API
--
-- Like mock_interviews, only our server code writes this table (with the secret key,
-- see src/lib/supabase/admin.ts), after it has checked the answer length and the
-- AI's reply (src/lib/interview/feedback.ts). Employers cannot read practice answers.

create table public.mock_interview_answers (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.mock_interviews (id) on delete cascade,
  -- Which question this answers: 0 is the first question in mock_interviews.questions.
  question_index smallint not null check (question_index between 0 and 9),
  -- The same limits as the server check in src/lib/interview/feedback.ts.
  answer text not null check (char_length(answer) between 20 and 2000),
  -- Lists of short sentences, e.g. ["You gave a concrete example."].
  strengths jsonb not null default '[]'::jsonb,
  improvements jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One saved answer per question. Answering again replaces it.
  unique (interview_id, question_index)
);

create trigger mock_interview_answers_set_updated_at before update on public.mock_interview_answers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.mock_interview_answers enable row level security;

create policy "Candidates and admins can view mock interview answers"
  on public.mock_interview_answers for select
  to authenticated
  using (
    exists (
      select 1 from public.mock_interviews mi
      where mi.id = interview_id
        and mi.candidate_id = (select auth.uid())
    )
    or (select private.is_admin())
  );

-- Extra safety on top of RLS: signed-in and signed-out users can only read this table.
revoke insert, update, delete on public.mock_interview_answers from anon, authenticated;
