-- Admin moderation (issue #96).
-- Admins can hide a suspicious company or job post, or remove it completely.
--
--   Hide:   sets is_hidden = true. A hidden job, or any job of a hidden company,
--           disappears from job search and job pages for everyone except the
--           job's owner and admins. Hiding can be undone.
--   Remove: deletes the row. Admins could already delete companies and jobs
--           (see 20261116074450_rls_policies.sql), so no new policy is needed.
--
-- Only admins can change is_hidden, and only through moderate_company() and
-- moderate_job() below. A trigger stops employers from un-hiding their own posts.

alter table public.companies
  add column is_hidden boolean not null default false;

alter table public.jobs
  add column is_hidden boolean not null default false;

-- ---------------------------------------------------------------------------
-- Job visibility: hidden jobs, and jobs of hidden companies, are left out.
-- Companies stay readable by everyone (no change), so the company check below
-- works for signed-out visitors too, and candidates still see the company name
-- on jobs they already applied to.
-- ---------------------------------------------------------------------------
drop policy "Signed-out visitors can view open jobs" on public.jobs;
drop policy "Signed-in users can view open jobs, their own jobs, or all if admin" on public.jobs;

create policy "Signed-out visitors can view open, visible jobs"
  on public.jobs for select
  to anon
  using (
    status = 'open'
    and not is_hidden
    and exists (
      select 1 from public.companies c
      where c.id = jobs.company_id and not c.is_hidden
    )
  );

create policy "Signed-in users can view open visible jobs, their own jobs, or all if admin"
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
    or private.owns_job(id)
    or (select private.is_admin())
  );

-- ---------------------------------------------------------------------------
-- Only admins may change is_hidden. Owners can still edit everything else.
-- (Changes made in the Supabase dashboard have no signed-in user and are allowed.)
-- ---------------------------------------------------------------------------
create function private.protect_is_hidden()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
     and new.is_hidden is distinct from old.is_hidden
     and not private.is_admin() then
    raise exception 'Only admins can hide or unhide posts.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger companies_protect_is_hidden before update on public.companies
  for each row execute function private.protect_is_hidden();

create trigger jobs_protect_is_hidden before update on public.jobs
  for each row execute function private.protect_is_hidden();

-- New rows cannot start hidden unless an admin creates them.
create function private.protect_new_is_hidden()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and new.is_hidden and not private.is_admin() then
    raise exception 'Only admins can hide posts.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger companies_protect_new_is_hidden before insert on public.companies
  for each row execute function private.protect_new_is_hidden();

create trigger jobs_protect_new_is_hidden before insert on public.jobs
  for each row execute function private.protect_new_is_hidden();

-- ---------------------------------------------------------------------------
-- Moderation functions, called from the /admin page with supabase.rpc().
-- They run as the database owner (security definer) so they can update a row
-- the admin does not own, but they only ever change is_hidden, and they check
-- that the caller is an admin first. Admins still cannot edit company details.
-- ---------------------------------------------------------------------------
create function public.moderate_company(company_id uuid, hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only admins can moderate companies.' using errcode = '42501';
  end if;
  update public.companies set is_hidden = hidden where id = company_id;
end;
$$;

create function public.moderate_job(job_id uuid, hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only admins can moderate jobs.' using errcode = '42501';
  end if;
  update public.jobs set is_hidden = hidden where id = job_id;
end;
$$;

-- Only signed-in users can call them (and the function itself checks for admin).
revoke execute on function public.moderate_company(uuid, boolean) from public, anon;
revoke execute on function public.moderate_job(uuid, boolean) from public, anon;
grant execute on function public.moderate_company(uuid, boolean) to authenticated;
grant execute on function public.moderate_job(uuid, boolean) to authenticated;
