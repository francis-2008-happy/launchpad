alter table public.profiles
  add column if not exists is_public boolean not null default false;

-- Public profile data is opt-in. Signed-out visitors may read only public
-- candidate profiles, and only the profile/repository/evidence rows below.
create policy "Public candidates are viewable by anyone"
  on public.profiles for select
  to anon
  using (is_public and role = 'candidate');

create policy "Public candidate repositories are viewable by anyone"
  on public.repositories for select
  to anon
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = repositories.profile_id
        and p.is_public
        and p.role = 'candidate'
    )
  );

create policy "Public candidate skills are viewable by anyone"
  on public.candidate_skills for select
  to anon
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = candidate_skills.profile_id
        and p.is_public
        and p.role = 'candidate'
    )
  );

alter publication supabase_realtime add table public.applications;
