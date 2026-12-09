# LaunchPad

LaunchPad is a proof-of-skill hiring platform. Candidates connect GitHub, and LaunchPad builds a verified skill profile from their real code, where every skill links to the repositories that prove it. Employers post jobs, review applicants ranked by how well their proven skills match, and use AI to understand each match.

Live site: https://launchpad-sooty-delta.vercel.app

Built by Francis Happy, Maxwell Balla Nvani, and Godwin Akpan Essien for CSE 499 at BYU-Pathway. The full plan is in [docs/project-plan.md](docs/project-plan.md).

## Features

- **Candidates:** sign in with GitHub, import repositories, get skills detected from real code, feature their best projects, share a public profile, apply to jobs, follow application stages live, and practice with AI mock interview questions and feedback.
- **Employers:** create a company profile, post and edit jobs with required skills, see applicants ranked by skill match, change application stages, and ask AI to explain a match.
- **Admins:** hide or remove suspicious companies and job posts at `/admin`.
- **Everyone:** search open jobs by keyword, skill, and remote or on-site.

## Tech stack

Next.js (App Router), React, TypeScript, Tailwind CSS, Supabase (PostgreSQL, Auth with GitHub, Storage, Realtime, Row Level Security), the GitHub REST API, Google Gemini for AI features, Resend for email, Jest and Playwright for tests, GitHub Actions for CI, and Vercel for hosting.

## Getting started

You need [Node.js](https://nodejs.org) 24 (LTS), Git, and a free [Supabase](https://supabase.com) project.

### 1. Install

```bash
git clone https://github.com/francis-2008-happy/launchpad.git
cd launchpad
npm install
cp .env.example .env.local   # then fill in the values (step 3)
```

### 2. Set up Supabase

1. Create a Supabase project.
2. Apply the database migrations (tables, Row Level Security, skills list):

   ```bash
   npx supabase@3.1.0 login
   npx supabase@3.1.0 link --project-ref <your-project-ref>
   npx supabase@3.1.0 db push
   ```

3. Turn on GitHub sign in:
   1. On GitHub, go to Settings, then Developer settings, then OAuth Apps, and create a new OAuth app. Set the callback URL to `https://<your-project-ref>.supabase.co/auth/v1/callback`.
   2. In Supabase, go to Authentication, then Sign In / Providers, then GitHub. Turn it on and paste the app's Client ID and Client Secret.
   3. In Supabase, go to Authentication, then URL Configuration. Set the Site URL to your app's URL and add `http://localhost:3000/auth/callback` (and your production `/auth/callback` URL) to the Redirect URLs.

### 3. Environment variables

Every variable is explained in [.env.example](.env.example). Copy it to `.env.local` (never committed) and fill in:

| Variable | Needed for | Where to get it |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Links in emails, page metadata | `http://localhost:3000` locally, your domain in production |
| `NEXT_PUBLIC_SUPABASE_URL` | Everything | Supabase, Project Settings, API Keys |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Everything | Supabase, Project Settings, API Keys |
| `SUPABASE_SECRET_KEY` | GitHub import, saving AI results, stage emails (server only) | Supabase, Project Settings, API Keys, Secret keys |
| `GEMINI_API_KEY` | AI match analysis and mock interviews | [Google AI Studio](https://aistudio.google.com) |
| `GEMINI_MODEL` | Optional: a different Gemini model | Leave empty for the default |
| `GITHUB_TOKEN` | Optional: higher GitHub rate limit for the landing page preview | GitHub, personal access token, no scopes |
| `RESEND_API_KEY` | Application stage emails | [Resend](https://resend.com/api-keys) |
| `RESEND_FROM_EMAIL` | Sender for those emails | A verified Resend sender |

### 4. Run

```bash
npm run dev      # open http://localhost:3000
```

Sign in with GitHub and pick a role (candidate or employer). Admins are set by hand in Supabase, because users can never make themselves admin:

```sql
update public.profiles set role = 'admin' where github_username = '<username>';
```

## Commands

```bash
npm run dev          # start the dev server on http://localhost:3000
npm run lint         # ESLint
npm test             # Jest unit tests for the logic in src/lib/
npm run build        # production build (must pass before opening a PR)
npm run test:e2e     # Playwright end-to-end tests (see below)
```

## Testing

- **Unit tests (Jest):** `npm test`. Business logic in `src/lib/` (skill detection, match scoring, validation, AI prompt parsing) has tests next to the code, in `*.test.ts` files.
- **Database security tests:** `supabase/tests/rls-policies.sql` checks what each role can and cannot read and change. It runs inside a transaction that is always rolled back, so it is safe on a shared database:

  ```bash
  npx supabase@3.1.0 db query --remote --yes -f supabase/tests/rls-policies.sql
  ```

  The command always ends with an error on purpose. Look for `RESULT: N passed, 0 failed`.
- **End-to-end tests (Playwright):** see the next section.
- **CI:** every pull request runs lint, unit tests, and a production build on GitHub Actions.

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

## Deployment

The app is hosted on [Vercel](https://vercel.com). Every pull request gets a preview deployment, and every merge to `main` deploys to production.

1. Import the GitHub repository into Vercel (framework: Next.js, default settings).
2. In Vercel, go to Settings, then Environment Variables, and add every variable from the table above for Production (and Preview if you want previews to work). Set `NEXT_PUBLIC_SITE_URL` to the production URL.
3. Apply any new migrations to the production database with `npx supabase@3.1.0 db push`. Vercel does not run migrations.
4. Add the production `/auth/callback` URL to Supabase's Redirect URLs (Getting started, step 2).

The full release check is in [docs/release-checklist.md](docs/release-checklist.md).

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
  app/                  # pages and routes (Next.js App Router)
    (auth)/             # sign in
    auth/callback/      # finishes GitHub sign in
    onboarding/         # pick candidate or employer
    candidate/          # candidate dashboard, skill profile, applications
    employer/           # employer dashboard, company, jobs, applicants
    admin/              # moderation dashboard
    jobs/               # public job search and job details
    u/[github_username] # public candidate profiles
    api/                # route handlers
  components/           # shared UI components
  lib/
    supabase/           # server, browser, and server-only admin clients
    github/             # GitHub API client and skill detection
    matching/           # match scoring (pure functions, unit tested)
    ai/                 # Gemini calls and prompts
    validation/         # server-side input validation
  proxy.ts              # keeps sessions fresh and protects pages by role
  types/                # generated Supabase types
supabase/
  migrations/           # SQL migrations, one per schema change
  seed/                 # sample and demo data scripts
  tests/                # Row Level Security tests
tests/                  # Playwright end-to-end tests
docs/                   # project plan and proposal
```

## Favorite Quotes

**Francis Happy**

> “First, solve the problem. Then, write the code.” — John Johnson

**Godwin Akpan Essien**

> “The only way to learn a new programming language is by writing programs in it.” — Dennis Ritchie

**Maxwell Nvani**

> "First, do it. Then, do it right. Then, do it fast." — Kent Beck
