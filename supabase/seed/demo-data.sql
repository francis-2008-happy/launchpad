-- Demo data for the final demo video (issue #101).
--
-- Creates a clean, realistic set of SYNTHETIC data:
--   * 3 made-up employers, each with a company and open jobs that need real skills
--   * 6 made-up candidates, each with repositories that prove their skills
--   * applications from those candidates, at different stages
--
-- Every account here is fake. Emails end in @demo.launchpad.invalid (".invalid" is
-- a reserved domain that can never be a real address), and no one can sign in as
-- them. GitHub usernames start with "lpdemo-"; their repository links are
-- placeholders and will not open on GitHub.
--
-- Safe to run more than once: it first deletes everything it created last time
-- (all @demo.launchpad.invalid accounts, and with them their companies, jobs,
-- repositories, skills, and applications), then adds it all again.
--
-- Optional: to make the demo candidates also apply to YOUR jobs (so the applicant
-- ranking has people to rank), put your employer GitHub username in
-- presenter_employer_github below. Leave it empty to skip.
--
-- How to run it (see "Demo data" in the README):
--   npx supabase@3.1.0 db query --remote --yes -f supabase/seed/demo-data.sql

-- ---------------------------------------------------------------------------
-- Small helpers. pg_temp functions only exist while this script runs.
-- ---------------------------------------------------------------------------

-- Adds a fake user. The sign-up trigger creates their profile; we then fill it in.
create function pg_temp.demo_user(
  username text, full_name text, user_role public.user_role,
  headline text default null, location text default null
) returns uuid
language plpgsql as $$
#variable_conflict use_variable
declare
  new_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data)
  values (new_id, username || '@demo.launchpad.invalid', 'authenticated', 'authenticated',
          jsonb_build_object('user_name', username, 'full_name', full_name));

  update public.profiles
  set role = user_role, full_name = demo_user.full_name, github_username = username,
      headline = demo_user.headline, location = demo_user.location
  where id = new_id;

  return new_id;
end;
$$;

-- Adds an open (or closed) job with its required skills, looked up by name.
create function pg_temp.demo_job(
  company uuid, title text, description text, location text, is_remote boolean,
  skill_names text[], status public.job_status default 'open'
) returns uuid
language plpgsql as $$
#variable_conflict use_variable
declare
  new_id uuid;
begin
  insert into public.jobs (company_id, title, description, location, is_remote, status)
  values (company, title, description, location, is_remote, status)
  returning id into new_id;

  insert into public.job_skills (job_id, skill_id)
  select new_id, s.id from public.skills s where s.name = any (skill_names);

  return new_id;
end;
$$;

-- Adds a repository for a candidate, and the skills it proves.
create function pg_temp.demo_repo(
  candidate uuid, repo_name text, description text, language text, stars int,
  skill_names text[], featured text default null
) returns void
language plpgsql as $$
#variable_conflict use_variable
declare
  repo_id uuid;
  username text;
begin
  select github_username into username from public.profiles where id = candidate;

  insert into public.repositories
    (profile_id, github_id, name, url, description, primary_language, stars, pushed_at,
     is_featured, featured_description)
  values
    (candidate, 900000000 + (random() * 99999999)::int, repo_name,
     'https://github.com/' || username || '/' || repo_name, description, language, stars,
     now() - (random() * interval '90 days'), featured is not null, featured)
  returning id into repo_id;

  -- The first skill (the language) counts as "language"; the rest as "dependency",
  -- the same sources real GitHub imports use.
  insert into public.candidate_skills (profile_id, skill_id, repository_id, source)
  select candidate, s.id, repo_id,
         case when s.name = skill_names[1] then 'language' else 'dependency' end::public.skill_source
  from public.skills s
  where s.name = any (skill_names);
end;
$$;

do $demo$
declare
  presenter_employer_github text := '';  -- <-- optional: your employer GitHub username

  -- employers and companies
  e_tidewell uuid; e_kola uuid; e_harmattan uuid;
  c_tidewell uuid; c_kola uuid; c_harmattan uuid;
  -- jobs
  j_frontend uuid; j_mobile uuid; j_backend uuid; j_data uuid; j_fullstack uuid; j_devops uuid; j_grad uuid;
  -- candidates
  amara uuid; kwame uuid; lerato uuid; tomas uuid; grace uuid; daniel uuid;
  presenter_job record;
  removed int;
begin
  -- 1. Remove the demo data from any earlier run.
  delete from auth.users where email like '%@demo.launchpad.invalid';
  get diagnostics removed = row_count;
  raise notice 'Removed % old demo accounts.', removed;

  -- 2. Employers and their companies.
  e_tidewell  := pg_temp.demo_user('lpdemo-ruth-mensah', 'Ruth Mensah', 'employer');
  e_kola      := pg_temp.demo_user('lpdemo-ifeanyi-obi', 'Ifeanyi Obi', 'employer');
  e_harmattan := pg_temp.demo_user('lpdemo-sarah-jensen', 'Sarah Jensen', 'employer');

  insert into public.companies (owner_id, name, description, website) values
    (e_tidewell, 'Tidewell Health',
     'Tidewell Health builds appointment booking and patient record tools for small clinics across West Africa.',
     null)
  returning id into c_tidewell;
  insert into public.companies (owner_id, name, description, website) values
    (e_kola, 'Kolapay',
     'Kolapay makes mobile payments simple for market traders and small shops.',
     null)
  returning id into c_kola;
  insert into public.companies (owner_id, name, description, website) values
    (e_harmattan, 'Harmattan Learning',
     'Harmattan Learning runs online coding courses for students who learn on their phones.',
     null)
  returning id into c_harmattan;

  -- 3. Jobs, each with the skills it needs.
  j_frontend := pg_temp.demo_job(c_tidewell, 'Frontend Developer (React)',
    'Build the booking screens clinics use every day. You will turn designs into accessible, responsive React pages and work closely with our designer.' || chr(10) || chr(10) ||
    'Show us a React project you built, ideally one that works well on a phone.',
    'Accra, Ghana', true,
    array['JavaScript', 'TypeScript', 'React', 'Tailwind CSS', 'Responsive design', 'Accessibility']);

  j_mobile := pg_temp.demo_job(c_tidewell, 'Mobile Developer (Flutter)',
    'Help build our patient app for Android and iOS: reminders, offline records, and secure sign in.' || chr(10) || chr(10) ||
    'You have built a Flutter app and worked with a REST API.',
    'Accra, Ghana', false,
    array['Dart', 'Flutter', 'Firebase', 'REST APIs', 'Git']);

  j_backend := pg_temp.demo_job(c_kola, 'Backend Developer (Node.js)',
    'Design and build the payment APIs behind Kolapay. You will model data in PostgreSQL, write well-tested endpoints, and keep them fast.' || chr(10) || chr(10) ||
    'You have shipped a REST API with Node.js and write tests for your logic.',
    'Lagos, Nigeria', true,
    array['TypeScript', 'Node.js', 'Express', 'PostgreSQL', 'REST APIs', 'Unit testing']);

  j_data := pg_temp.demo_job(c_kola, 'Data Analyst',
    'Turn payment data into weekly dashboards and insights. You will write SQL, clean data with Python, and explain what you find.' || chr(10) || chr(10) ||
    'A GitHub project with a real analysis is the best way to show us your work.',
    'Lagos, Nigeria', true,
    array['Python', 'SQL', 'Data analysis', 'PostgreSQL']);

  j_devops := pg_temp.demo_job(c_kola, 'DevOps Engineer',
    'Keep our services reliable. You will improve our CI/CD pipeline, containerize services, and look after our cloud setup.' || chr(10) || chr(10) ||
    'You have set up a CI pipeline and deployed containers, even on a personal project.',
    null, true,
    array['Docker', 'Kubernetes', 'AWS', 'CI/CD', 'GitHub Actions', 'Linux']);

  j_fullstack := pg_temp.demo_job(c_harmattan, 'Full-Stack Developer (Next.js)',
    'Build course features end to end in our Next.js and Supabase app, from database tables to the pages students use.' || chr(10) || chr(10) ||
    'You have built a full-stack project with TypeScript and a SQL database.',
    null, true,
    array['TypeScript', 'Next.js', 'React', 'Supabase', 'PostgreSQL', 'Tailwind CSS']);

  j_grad := pg_temp.demo_job(c_harmattan, 'Junior Software Engineer (Graduate)',
    'Our graduate role. You will pair with senior engineers, fix bugs, and build small features while learning how a product team works.' || chr(10) || chr(10) ||
    'School and personal projects on GitHub count. We care about what you have built.',
    'Salt Lake City, Utah', true,
    array['JavaScript', 'React', 'HTML', 'CSS', 'Git', 'Code review']);

  -- A closed job, so the "closed" state shows in the employer dashboard.
  perform pg_temp.demo_job(c_harmattan, 'Content Developer (Python course)',
    'This role is filled.', null, true, array['Python', 'Git'], 'closed');

  -- 4. Candidates, each with repositories that prove their skills.
  amara := pg_temp.demo_user('lpdemo-amara-okafor', 'Amara Okafor', 'candidate',
    'Frontend developer who loves accessible, fast interfaces', 'Lagos, Nigeria');
  perform pg_temp.demo_repo(amara, 'clinic-booking-ui', 'Responsive booking screens for a small clinic', 'TypeScript', 24,
    array['TypeScript', 'React', 'Tailwind CSS', 'Responsive design', 'Accessibility', 'Jest'],
    'A booking flow for clinics, built mobile first and tested with screen readers.');
  perform pg_temp.demo_repo(amara, 'portfolio-site', 'My personal portfolio', 'JavaScript', 6,
    array['JavaScript', 'HTML', 'CSS', 'Responsive design']);
  perform pg_temp.demo_repo(amara, 'recipe-finder', 'Search recipes by what is in your fridge', 'TypeScript', 11,
    array['TypeScript', 'Next.js', 'React', 'REST APIs']);

  kwame := pg_temp.demo_user('lpdemo-kwame-asante', 'Kwame Asante', 'candidate',
    'Mobile developer building offline-first Flutter apps', 'Kumasi, Ghana');
  perform pg_temp.demo_repo(kwame, 'farm-market-app', 'Flutter app connecting farmers and buyers', 'Dart', 31,
    array['Dart', 'Flutter', 'Firebase', 'REST APIs'],
    'Lets farmers list produce offline and sync when they get signal.');
  perform pg_temp.demo_repo(kwame, 'expense-tracker', 'Simple Flutter expense tracker', 'Dart', 4,
    array['Dart', 'Flutter', 'Git']);

  lerato := pg_temp.demo_user('lpdemo-lerato-dlamini', 'Lerato Dlamini', 'candidate',
    'Backend developer focused on clean, tested APIs', 'Johannesburg, South Africa');
  perform pg_temp.demo_repo(lerato, 'wallet-api', 'REST API for a mobile wallet', 'TypeScript', 42,
    array['TypeScript', 'Node.js', 'Express', 'PostgreSQL', 'REST APIs', 'Unit testing', 'Jest'],
    'A payments API with full test coverage and database migrations.');
  perform pg_temp.demo_repo(lerato, 'deploy-pipeline', 'CI pipeline and Docker setup for my projects', 'Shell', 9,
    array['Shell', 'Docker', 'GitHub Actions', 'CI/CD', 'Linux']);

  tomas := pg_temp.demo_user('lpdemo-tomas-silva', 'Tomás Silva', 'candidate',
    'Data analyst who likes turning messy data into clear answers', 'Remote');
  perform pg_temp.demo_repo(tomas, 'market-prices-analysis', 'Analysis of food prices over five years', 'Python', 18,
    array['Python', 'SQL', 'Data analysis', 'PostgreSQL'],
    'Cleaned five years of price data and showed which foods rose fastest.');
  perform pg_temp.demo_repo(tomas, 'ml-sandbox', 'Small machine learning experiments', 'Python', 3,
    array['Python', 'Machine learning', 'PyTorch']);

  grace := pg_temp.demo_user('lpdemo-grace-nwosu', 'Grace Nwosu', 'candidate',
    'Full-stack developer and BYU-Pathway student', 'Abuja, Nigeria');
  perform pg_temp.demo_repo(grace, 'study-groups', 'Next.js app for finding study partners', 'TypeScript', 15,
    array['TypeScript', 'Next.js', 'React', 'Supabase', 'PostgreSQL', 'Tailwind CSS', 'Authentication'],
    'A Supabase-backed app with sign in, groups, and real-time chat.');
  perform pg_temp.demo_repo(grace, 'todo-cli', 'Command-line to-do list', 'JavaScript', 2,
    array['JavaScript', 'Node.js', 'Git']);

  daniel := pg_temp.demo_user('lpdemo-daniel-park', 'Daniel Park', 'candidate',
    'Recent graduate learning web development', 'Provo, Utah');
  perform pg_temp.demo_repo(daniel, 'class-projects', 'Projects from my web development courses', 'JavaScript', 1,
    array['JavaScript', 'HTML', 'CSS', 'Git']);

  -- Two candidates share a public profile, so /u/<username> can be shown in the demo.
  update public.profiles set is_public = true where id in (amara, grace);

  -- 5. Applications at different stages, so dashboards and ranking have something to show.
  insert into public.applications (job_id, candidate_id, stage) values
    (j_frontend,  amara,  'interviewing'),
    (j_frontend,  grace,  'reviewing'),
    (j_frontend,  daniel, 'applied'),
    (j_mobile,    kwame,  'offered'),
    (j_backend,   lerato, 'interviewing'),
    (j_backend,   grace,  'applied'),
    (j_devops,    lerato, 'applied'),
    (j_data,      tomas,  'reviewing'),
    (j_fullstack, grace,  'applied'),
    (j_fullstack, amara,  'applied'),
    (j_grad,      daniel, 'applied'),
    (j_grad,      kwame,  'rejected');

  -- 6. Optional: the demo candidates also apply to the presenter's open jobs.
  if presenter_employer_github <> '' then
    for presenter_job in
      select j.id from public.jobs j
      join public.companies c on c.id = j.company_id
      join public.profiles p on p.id = c.owner_id
      where p.github_username = presenter_employer_github and j.status = 'open'
    loop
      insert into public.applications (job_id, candidate_id)
      select presenter_job.id, unnest(array[amara, kwame, lerato, tomas, grace, daniel])
      on conflict (job_id, candidate_id) do nothing;
    end loop;
    raise notice 'Demo candidates applied to the open jobs of %.', presenter_employer_github;
  end if;

  raise notice 'Added 3 companies, 8 jobs, 6 candidates, and their applications.';
end
$demo$;
