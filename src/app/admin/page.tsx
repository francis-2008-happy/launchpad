// Admin moderation dashboard (issue #96).
// Lists the most recent companies and job posts, newest first, with buttons to
// hide, unhide, or remove each one. Only admins can open it: proxy.ts sends
// everyone else away, requireAdmin() checks again here, and the database
// checks a third time when an action runs.
//
// The parts that load data read the session cookie, so they sit inside
// <Suspense> and the page heading can still be pre-rendered.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ModerationButtons } from "@/components/moderation-buttons";
import { requireAdmin } from "@/lib/admin/require-admin";

export const metadata: Metadata = { title: "Moderation | LaunchPad" };

// How many of each to show. Enough for a class project; add paging if it grows.
const RECENT_LIMIT = 50;

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Moderation</h1>
      <p className="mt-3 text-lg text-muted">
        Hide or remove suspicious companies and job posts. Hidden posts no longer appear in job search.
      </p>

      <Suspense fallback={<ListSkeleton />}>
        <ModerationLists />
      </Suspense>
    </main>
  );
}

async function ModerationLists() {
  const { supabase } = await requireAdmin();

  const [{ data: companies }, { data: jobs }] = await Promise.all([
    supabase
      .from("companies")
      .select("id, name, website, is_hidden, created_at, jobs(count)")
      .order("created_at", { ascending: false })
      .limit(RECENT_LIMIT),
    supabase
      .from("jobs")
      .select("id, title, status, is_hidden, created_at, company:companies(name, is_hidden)")
      .order("created_at", { ascending: false })
      .limit(RECENT_LIMIT),
  ]);

  return (
    <>
      <section aria-labelledby="companies-heading" className="mt-12">
        <h2 id="companies-heading" className="text-2xl font-extrabold tracking-tight">
          Recent companies
        </h2>
        {!companies || companies.length === 0 ? (
          <EmptyState text="No companies yet." />
        ) : (
          <ul className="mt-5 grid grid-cols-1 gap-4">
            {companies.map((company) => {
              const jobCount = company.jobs[0]?.count ?? 0;
              return (
                <li key={company.id} className={`rounded-2xl border border-border bg-card p-5 sm:p-6 ${company.is_hidden ? "opacity-75" : ""}`}>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words text-lg font-bold">{company.name}</h3>
                        {company.is_hidden && <HiddenBadge />}
                      </div>
                      <p className="mt-1 text-sm text-muted">
                        {jobCount} {jobCount === 1 ? "job" : "jobs"} · Joined {dateFormat.format(new Date(company.created_at))}
                      </p>
                      {company.website && (
                        <a
                          href={company.website}
                          target="_blank"
                          rel="noreferrer nofollow"
                          className="mt-1 block truncate text-sm text-primary-text hover:underline"
                        >
                          {company.website}
                        </a>
                      )}
                    </div>
                    <ModerationButtons target="company" id={company.id} name={company.name} isHidden={company.is_hidden} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="jobs-heading" className="mt-14">
        <h2 id="jobs-heading" className="text-2xl font-extrabold tracking-tight">
          Recent job posts
        </h2>
        {!jobs || jobs.length === 0 ? (
          <EmptyState text="No job posts yet." />
        ) : (
          <ul className="mt-5 grid grid-cols-1 gap-4">
            {jobs.map((job) => {
              const companyHidden = job.company?.is_hidden ?? false;
              return (
                <li key={job.id} className={`rounded-2xl border border-border bg-card p-5 sm:p-6 ${job.is_hidden ? "opacity-75" : ""}`}>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/jobs/${job.id}`} className="break-words text-lg font-bold hover:underline">
                          {job.title}
                        </Link>
                        {job.is_hidden && <HiddenBadge />}
                        {job.status === "closed" && (
                          <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-muted">Closed</span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-muted">
                        {job.company?.name ?? "Unknown company"} · Posted {dateFormat.format(new Date(job.created_at))}
                      </p>
                      {companyHidden && !job.is_hidden && (
                        <p className="mt-1 text-sm text-muted">Not in job search because its company is hidden.</p>
                      )}
                    </div>
                    <ModerationButtons target="job" id={job.id} name={job.title} isHidden={job.is_hidden} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

function HiddenBadge() {
  return <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950 dark:text-red-300">Hidden</span>;
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="mt-5 rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
      <p className="text-muted">{text}</p>
    </div>
  );
}

// Grey placeholder cards shown while the lists load.
function ListSkeleton() {
  return (
    <div aria-hidden="true" className="mt-12 animate-pulse">
      <div className="h-8 w-48 rounded bg-surface" />
      <div className="mt-5 grid grid-cols-1 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-2xl border border-border bg-card" />
        ))}
      </div>
    </div>
  );
}
