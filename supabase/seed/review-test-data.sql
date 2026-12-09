-- Review what is in the database before the demo (issue #101). READ ONLY:
-- this script changes nothing.
--
-- It lists every account and company with how much data hangs off it, so the
-- team can decide which ones are old test data. Put those in
-- supabase/seed/remove-test-data.sql to remove them.
--
-- Demo accounts from demo-data.sql (usernames starting with "lpdemo-") are left out.
--
-- How to run it:
--   npx supabase@3.1.0 db query --remote -f supabase/seed/review-test-data.sql

select
  p.github_username,
  p.role,
  p.full_name,
  p.created_at::date as joined,
  (select count(*) from public.companies c where c.owner_id = p.id) as companies,
  (select count(*) from public.jobs j join public.companies c on c.id = j.company_id where c.owner_id = p.id) as jobs,
  (select count(*) from public.repositories r where r.profile_id = p.id) as repositories,
  (select count(*) from public.applications a where a.candidate_id = p.id) as applications_sent
from public.profiles p
where p.github_username is null or p.github_username not like 'lpdemo-%'
order by p.created_at;

select
  c.name as company,
  p.github_username as owner,
  c.created_at::date as created,
  count(j.id) as jobs,
  string_agg(j.title, ', ' order by j.created_at) as job_titles
from public.companies c
join public.profiles p on p.id = c.owner_id
left join public.jobs j on j.company_id = c.id
where p.github_username is null or p.github_username not like 'lpdemo-%'
group by c.id, c.name, p.github_username, c.created_at
order by c.created_at;
