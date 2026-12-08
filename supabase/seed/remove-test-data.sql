-- Remove old test data before the demo (issue #101).
--
-- Only removes what you list below. Nothing else is touched.
--   remove_accounts:  GitHub usernames of test ACCOUNTS to delete completely
--                     (their profile, company, jobs, repositories, applications).
--   remove_companies: names of test COMPANIES to delete (with their jobs and
--                     applications). The owner's account is kept.
--   remove_jobs:      titles of test JOBS to delete (with their applications).
--
-- Starts as a DRY RUN: it only reports what it would delete. When the report
-- looks right, change dry_run to false and run it again. Deleting cannot be undone.
--
-- Run review-test-data.sql first to see what is in the database.
--
-- How to run it:
--   npx supabase@3.1.0 db query --remote --yes -f supabase/seed/remove-test-data.sql

do $cleanup$
declare
  dry_run boolean := true;          -- <-- change to false to really delete

  remove_accounts  text[] := array[]::text[];  -- e.g. array['test-employer-1', 'my-second-account']
  remove_companies text[] := array[]::text[];  -- e.g. array['Test Co', 'asdf']
  remove_jobs      text[] := array[]::text[];  -- e.g. array['test job', 'Software Engineer TEST']

  n_accounts int; n_companies int; n_jobs int;
begin
  -- Demo accounts are managed by demo-data.sql, not here.
  if exists (select 1 from unnest(remove_accounts) u where u like 'lpdemo-%') then
    raise exception 'Do not list lpdemo- accounts here. Re-run demo-data.sql instead.';
  end if;

  select count(*) into n_accounts from public.profiles where github_username = any (remove_accounts);
  select count(*) into n_companies from public.companies where name = any (remove_companies);
  select count(*) into n_jobs from public.jobs where title = any (remove_jobs);

  raise notice 'Matches: % accounts, % companies, % jobs.', n_accounts, n_companies, n_jobs;

  if dry_run then
    raise notice 'DRY RUN: nothing was deleted. Set dry_run to false to delete these.';
    return;
  end if;

  -- Jobs and companies first, then accounts. Deleting an auth user also deletes
  -- their profile and everything that belongs to it (on delete cascade).
  delete from public.jobs where title = any (remove_jobs);
  delete from public.companies where name = any (remove_companies);
  delete from auth.users where id in (select id from public.profiles where github_username = any (remove_accounts));

  raise notice 'Deleted % accounts, % companies, % jobs.', n_accounts, n_companies, n_jobs;
end
$cleanup$;
