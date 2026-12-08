# Release checklist

Use this for the final production release (issue #100), and again before any demo.
Tick each box in the issue as you go.

## 1. Code is ready

- [ ] All Sprint 4 pull requests are merged into `main`.
- [ ] The CI check on `main` is green (lint, unit tests, build).
- [ ] Vercel shows the latest `main` commit as the current production deployment.

## 2. Environment variables are set in Vercel

In Vercel, go to the project, then Settings, then Environment Variables, and check that each one
is set for **Production**. Compare against [.env.example](../.env.example).

- [ ] `NEXT_PUBLIC_SITE_URL` (the production URL, for example `https://launchpad-sooty-delta.vercel.app`)
- [ ] `NEXT_PUBLIC_SUPABASE_URL`
- [ ] `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- [ ] `SUPABASE_SECRET_KEY` (server only, never with a `NEXT_PUBLIC_` prefix)
- [ ] `GEMINI_API_KEY`
- [ ] `RESEND_API_KEY`
- [ ] `RESEND_FROM_EMAIL`
- [ ] Optional: `GEMINI_MODEL`, `GITHUB_TOKEN`

After changing any variable, redeploy (Deployments, then the latest one, then Redeploy) so it takes effect.

## 3. All migrations are applied to the production database

```bash
npx supabase@3.1.0 login
npx supabase@3.1.0 link --project-ref <production-project-ref>
npx supabase@3.1.0 migration list        # compare the Local and Remote columns
npx supabase@3.1.0 db push --include-all
```

- [ ] `migration list` shows every local migration in the Remote column too.

`--include-all` is needed because some migrations were merged with a timestamp older than
ones already applied (for example `20261203100000_public_profiles.sql`). Without it, the CLI
may skip them.

- [ ] Run the Row Level Security tests and check for `RESULT: N passed, 0 failed`:

  ```bash
  npx supabase@3.1.0 db query --remote --yes -f supabase/tests/rls-policies.sql
  ```

## 4. Supabase Auth points at production

In Supabase, go to Authentication, then URL Configuration.

- [ ] Site URL is the production URL.
- [ ] Redirect URLs include `https://<production-url>/auth/callback`.

## 5. The live site works end to end

Use a phone (or the browser's mobile view) for at least one pass.

**Candidate**
- [ ] Sign in with GitHub, pick "candidate".
- [ ] Click "Import my repositories"; skills appear, each linked to its repositories.
- [ ] Feature a project; make the profile public and open the shared link signed out.
- [ ] Search jobs by keyword and skill; open a job.
- [ ] Click "Analyze my match"; the AI result appears and is still there after a reload.
- [ ] Apply; the application shows on "My applications".
- [ ] Open "Practice interview" on a job, generate questions, and get feedback on one answer.

**Employer**
- [ ] Sign in with a second GitHub account, pick "employer".
- [ ] Create the company profile with a logo.
- [ ] Post a job with required skills; it appears in job search.
- [ ] Open the applicants list; applicants are ranked by match. Click "Analyze match" on one.
- [ ] Change an applicant's stage; the candidate's "My applications" updates without a reload, and the stage email arrives.

**Admin**
- [ ] Hide a job at `/admin`; it disappears from job search. Unhide it.

## 6. Demo data

- [ ] Old test data removed and demo data added (see "Demo data" in the README).
