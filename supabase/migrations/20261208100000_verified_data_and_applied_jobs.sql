-- Two fixes from team testing (issue #99).
--
-- 1. Candidates can see jobs they applied to, even after the job is closed or hidden.
--    Before, an application vanished from "My applications" when the employer closed
--    the job, together with its "Offered" or "Rejected" stage.
--
-- 2. "Verified" skills can no longer be faked through the API.
--    Before, a signed-in candidate could, with their own session:
--      * change their github_username to someone else's and import that person's repos;
--      * insert repositories and candidate_skills rows pointing at anything.
--    Now the GitHub details on a profile are set only by the sign-up trigger, and
--    repositories and skills are written only by the server's import
--    (importRepositories in src/app/candidate/actions.ts), using the server-only
--    secret key after it has scanned the candidate's real GitHub repositories.
--    Row Level Security cannot express "this row came from GitHub", so this is the
--    case CLAUDE.md allows the secret key for.

-- ---------------------------------------------------------------------------
-- 1. Jobs a candidate applied to
-- ---------------------------------------------------------------------------

-- True if the signed-in user applied to this job. SECURITY DEFINER so it can read
-- applications without that table's policies (which look at jobs) causing a loop.
create function private.applied_to_job(job uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.applications a
    where a.job_id = job and a.candidate_id = (select auth.uid())
  );
$$;

revoke execute on function private.applied_to_job(uuid) from public, anon;
grant execute on function private.applied_to_job(uuid) to authenticated;

-- Same rule as in 20261208090000_admin_moderation.sql, plus "or I applied to it".
drop policy "Signed-in users can view open visible jobs, their own jobs, or all if admin" on public.jobs;

create policy "Signed-in users can view open visible jobs, jobs they applied to, their own jobs, or all if admin"
  on public.jobs for select
  to authenticated
  using (
    (
      status = 'open'
      and not is_hidden
      and exists (
        select 1 from public.companies c
        where c.id = jobs.company_id and not c.is_hidden
      )
    )
    or private.applied_to_job(id)
    or private.owns_job(id)
    or (select private.is_admin())
  );

-- ---------------------------------------------------------------------------
-- 2a. Profiles: users may edit only the fields LaunchPad lets them edit.
-- github_username, full_name, and avatar_url come from GitHub at sign up.
-- (Same column-grant approach as applications.stage in the RLS migration.)
-- ---------------------------------------------------------------------------
revoke insert, update on public.profiles from anon, authenticated;
grant update (role, headline, location, timezone, is_public) on public.profiles to authenticated;
-- Profiles are created only by the sign-up trigger (private.handle_new_user).
drop policy "Users can create their own profile" on public.profiles;

-- ---------------------------------------------------------------------------
-- 2b. Repositories: candidates may only feature or un-feature their own.
-- Adding, refreshing, and deleting are done by the server's import.
-- ---------------------------------------------------------------------------
revoke insert, update on public.repositories from anon, authenticated;
grant update (is_featured, featured_description) on public.repositories to authenticated;
drop policy "Candidates can import their own repositories" on public.repositories;

-- ---------------------------------------------------------------------------
-- 2c. Candidate skills: written only by the server's import.
-- ---------------------------------------------------------------------------
revoke insert, update on public.candidate_skills from anon, authenticated;
drop policy "Candidates can add their own skills" on public.candidate_skills;
