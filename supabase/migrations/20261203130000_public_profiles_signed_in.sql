-- Public profiles must look the same to signed-in visitors as to signed-out
-- ones. The policies added in 20261203100000_public_profiles.sql only covered
-- the anon role, so a signed-in employer or candidate opening /u/<username>
-- saw the profile name but no skills or repositories. Extend them to the
-- authenticated role too. (Profiles are already readable by signed-in users.)

alter policy "Public candidate repositories are viewable by anyone"
  on public.repositories
  to anon, authenticated;

alter policy "Public candidate skills are viewable by anyone"
  on public.candidate_skills
  to anon, authenticated;
