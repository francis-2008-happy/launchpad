# launchpad

Proof-of-skill hiring platform that builds verified developer profiles from real GitHub code. Built with Next.js, TypeScript, and Supabase

## Getting started

You need [Node.js](https://nodejs.org) (LTS) and Git.

```bash
git clone https://github.com/francis-2008-happy/launchpad.git
cd launchpad
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # open http://localhost:3000
```

Other commands:

```bash
npm run lint    # check code style
npm run build   # production build (must pass before opening a PR)
npm test        # unit tests (Jest) for the logic in src/lib/
```

## End-to-end application flow

The Playwright test uses synthetic candidate and employer accounts only. Create
two test accounts in your development Supabase project, choose roles for them,
and create an open test job owned by the employer.

Log in in two separate browser profiles, save each Playwright storage state,
then run:

```bash
npx playwright install chromium
PLAYWRIGHT_CANDIDATE_STORAGE=./test-data/candidate.json \
PLAYWRIGHT_EMPLOYER_STORAGE=./test-data/employer.json \
PLAYWRIGHT_TEST_JOB_ID=<synthetic-job-id> \
npm run test:e2e
```

On Windows PowerShell, set the variables with `$env:NAME = "value"` before
running `npm run test:e2e`. Set `PLAYWRIGHT_BASE_URL` to test a deployed
environment instead of starting the local development server.

The public-profile test also uses a synthetic candidate storage state. Set
`PLAYWRIGHT_PUBLIC_PROFILE_USERNAME` to that candidate's GitHub username and
make the synthetic candidate profile public in LaunchPad before running the
suite. Public-profile and private-profile tests must never use real accounts.

## Sample data

The skills list (about 70 languages, frameworks, tools, and practices) is added by a migration, so every environment has it.

To add sample jobs for testing job search, job details, and matching:

1. Sign in to LaunchPad as an employer and create your company profile.
2. Open `supabase/seed/sample-jobs.sql` and change `employer_github` to your GitHub username.
3. Run:

   ```bash
   npx supabase@3.1.0 db query --remote --yes -f supabase/seed/sample-jobs.sql
   ```

This adds 7 jobs (6 open, 1 closed) with required skills to your company. Running it again skips jobs that already exist.

## Demo data

For the demo video, `supabase/seed/demo-data.sql` adds a clean set of synthetic data: 3 companies, 8 jobs with required skills, and 6 candidates with repositories, skills, and applications at different stages. Two candidates have public profiles.

All demo accounts are fake. Their emails end in `@demo.launchpad.invalid`, their GitHub usernames start with `lpdemo-`, nobody can sign in as them, and their repository links are placeholders. Running the script again replaces the old demo data with a fresh copy.

1. (Optional) To have the demo candidates apply to your own jobs, set `presenter_employer_github` at the top of the script to your employer GitHub username.
2. Run:

   ```bash
   npx supabase@3.1.0 db query --remote --yes -f supabase/seed/demo-data.sql
   ```

To clean out old test data first:

1. See what is in the database (read only):

   ```bash
   npx supabase@3.1.0 db query --remote -f supabase/seed/review-test-data.sql
   ```

2. List the test accounts, companies, or jobs to remove in `supabase/seed/remove-test-data.sql`, then run it. It starts as a dry run that only reports what it would delete. Set `dry_run` to `false` and run it again to delete.

## Project structure

```
src/
  app/          # pages and routes (Next.js App Router)
  components/   # shared UI components
  lib/          # helpers, Supabase clients, business logic
  types/        # shared TypeScript types
docs/           # project plan and proposal
```

## Favorite Quotes

**Francis Happy**

> “First, solve the problem. Then, write the code.” — John Johnson

**Godwin Akpan Essien**

> “The only way to learn a new programming language is by writing programs in it.” — Dennis Ritchie

**Maxwell Nvani**

> "First, do it. Then, do it right. Then, do it fast." — Kent Beck
